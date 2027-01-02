"""Amigos, convites e o total de vitórias de quem entrou com o Google.

Fica na mesma tabela das contas, em linhas que só o servidor escreve (o navegador só grava a linha do próprio perfil):
    social:<conta>   {codigo, amigos: [conta], pedidos: [conta], vitorias}
    codigo:<CODIGO>  {conta}
A linha social nasce no primeiro uso. Amizade só vale quando cada um está na lista do outro.
Convites, quem está com o site aberto e os limites ficam só na memória.
"""
import json
import random
import re
import secrets
import threading
import time
from collections import OrderedDict, deque

LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"    # as mesmas dos códigos de sala
# Os mesmos de vitrine/js/perfil.js
EMBLEMAS = ("ficha", "raio", "coroa", "dado", "fantasma", "foguete", "controle", "caveira", "estrela", "raposa", "bola", "espada")
COR = "#ffd45c"
MAX_AMIGOS, MAX_PEDIDOS = 100, 50
ABERTO = 50             # segundos em que a pessoa conta como "com o site aberto" depois da última consulta
VALE_CONVITE = 300
MAX_CONVITES = 20       # esperando por pessoa
ENTRE_CHAMADAS = 10
TENTATIVAS, JANELA = 20, 600   # pedidos de amizade por conta a cada dez minutos
RELE = 300              # de quanto em quanto tempo a contagem de pedidos volta ao banco
MAX_MEMORIA = 5000      # contas lembradas em cada lista da memória
MAX_FILA = 2000         # vitórias esperando o banco voltar
PAUSA, MAIOR_PAUSA = 1, 60
LOTE = 50               # linhas por leitura, para o endereço não ficar grande demais
agora = time.monotonic


class ForaDoAr(Exception):
    """O Google ou o Supabase não respondeu como devia."""


class SemConta(Exception):
    """Ninguém entrou neste aparelho, ou a conta foi apagada."""


class Recusa(Exception):
    """O pedido não pode ser feito. Leva o texto para a tela e o código da resposta."""
    def __init__(self, texto, codigo):
        super().__init__(texto)
        self.texto, self.codigo = texto, codigo


class Memoria:
    """Um dicionário com prazo e tamanho máximo: sai quem foi mexido há mais tempo. Usar com a trava de Amigos."""
    def __init__(self, vale):
        self.vale, self.d = vale, OrderedDict()

    def le(self, k, senao=None):
        x = self.d.get(k)
        return x[1] if x and agora() - x[0] < self.vale else senao

    def poe(self, k, v):
        self.d[k] = agora(), v
        self.d.move_to_end(k)
        while self.d and (len(self.d) > MAX_MEMORIA or agora() - next(iter(self.d.values()))[0] >= self.vale):
            self.d.popitem(last=False)

    def tira(self, k):
        self.d.pop(k, None)


def _lista(x):
    return [i for i in x if isinstance(i, str) and re.fullmatch(r"[0-9a-f]{64}", i)] if isinstance(x, list) else []


def _vitorias(x):
    return x if type(x) is int and x > 0 else 0


def _sem(quem, *campos):
    """Uma mudança que tira a pessoa destas listas."""
    def faz(d):
        for c in campos:
            d[c] = [i for i in d[c] if i != quem]
    return faz


def _pessoa(quem, linha):
    """O que os outros veem de uma conta. Vem do perfil que o navegador escreveu, então passa por conferência."""
    emblema, cor = linha.get("emblema"), linha.get("cor")
    nome = "".join(c for c in linha.get("nome") or "" if c >= " " and c not in "\x7f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069").strip()[:14]
    return {"id": quem[:16], "nome": nome, "emblema": emblema if emblema in EMBLEMAS else EMBLEMAS[0],
            "cor": cor if isinstance(cor, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", cor) else COR}


class Amigos:
    def __init__(self, contas):
        self.contas = contas
        self.trava = threading.Lock()           # protege a memória; é folha: nada é chamado com ela presa
        self.abertos = Memoria(ABERTO)          # conta -> True
        self.convites = Memoria(VALE_CONVITE)   # conta -> [convite]
        self.chamadas = Memoria(ENTRE_CHAMADAS)  # (quem chama, amigo) -> True
        self.tentativas = Memoria(JANELA)       # conta -> [horários]
        self.contagem = Memoria(RELE)           # conta -> (versão da linha, pedidos)
        self.ultimo = 0
        self.vez = threading.Condition()        # protege a fila; também é folha
        self.fila, self.total, self.operario = OrderedDict(), 0, None  # (o que fazer, conta) -> marcas, na ordem

    # ---------- O banco ----------
    def _varias(self, ids, colunas):
        """Lê várias linhas de uma vez. Devolve {id: linha}; as que não existem ficam de fora."""
        achadas, ids = {}, list(dict.fromkeys(ids))
        for i in range(0, len(ids), LOTE):
            lote = ",".join(f'"{x}"' for x in ids[i:i + LOTE])  # com aspas, porque alguns ids têm ":"
            for linha in self.contas._tabela("GET", {"id": f"in.({lote})", "select": "id," + colunas}) or []:
                achadas[linha["id"]] = linha
        return achadas

    def _social(self, quem):
        linha = self.contas._le("social:" + quem)
        p = linha["perfil"] if isinstance(linha["perfil"], dict) else {}
        d = {"codigo": p.get("codigo") or "", "amigos": _lista(p.get("amigos")), "pedidos": _lista(p.get("pedidos")), "vitorias": _vitorias(p.get("vitorias"))}
        self._conta_pedidos(quem, linha["versao"], d)
        return linha, d

    def _conta_pedidos(self, quem, versao, d):
        with self.trava:
            antes = self.contagem.le(quem)
            if not antes or versao >= antes[0]:
                self.contagem.poe(quem, (versao, len(d["pedidos"])))

    def _muda(self, quem, faz, marca=None):
        """Muda a linha social sem atropelar outra mudança. `faz` mexe nas listas e pode rodar mais de uma vez.
        Só a vitória troca a marca: se a resposta se perdeu, ela conta que a soma já foi feita."""
        for vez in range(12):
            linha, d = self._social(quem)
            if marca and linha["marca"] == marca:
                return d
            antes = json.dumps(d)
            faz(d)
            if json.dumps(d) == antes:
                return d
            novo = {"versao": linha["versao"] + 1, "marca": marca or linha["marca"], "perfil": d}
            if self.contas._tabela("PATCH", {"id": "eq.social:" + quem, "versao": f"eq.{linha['versao']}", "select": "versao"}, novo, "return=representation"):
                self._conta_pedidos(quem, novo["versao"], d)
                return d
            time.sleep(random.uniform(.01, .04) * (vez + 1))
        raise ForaDoAr

    def _cria(self, id_, perfil):
        """Cria uma linha. Devolve falso se ela já existia."""
        return bool(self.contas._tabela("POST", {"on_conflict": "id", "select": "id"}, {"id": id_, "perfil": perfil}, "resolution=ignore-duplicates,return=representation"))

    def _apaga(self, *ids):
        self.contas._tabela("DELETE", {"id": "in.(" + ",".join(f'"{x}"' for x in ids) + ")"}, prefere="return=minimal")

    def _meu(self, quem):
        """A linha social de quem tem conta. Na primeira vez, cria."""
        try:
            return self._social(quem)[1]
        except SemConta:
            self.contas._le(quem)  # a conta foi apagada? Então nada nasce
        for _ in range(5):
            codigo = "".join(secrets.choice(LETRAS) for _ in range(8))
            if self._cria("codigo:" + codigo, {"conta": quem}):
                break
        else:
            raise ForaDoAr
        if not self._cria("social:" + quem, {"codigo": codigo, "amigos": [], "pedidos": [], "vitorias": 0}):
            self._apaga("codigo:" + codigo)  # outro pedido criou antes
        try:
            self.contas._le(quem)
        except SemConta:  # apagaram a conta bem no meio
            self._apaga("social:" + quem, "codigo:" + codigo)
            raise
        return self._social(quem)[1]

    # ---------- As vitórias e o que fica para depois ----------
    def soma_vitoria(self, ids):
        """Volta na hora: pode ser chamada com a partida parada. A gravação vai em segundo plano."""
        for quem in dict.fromkeys(ids):
            if isinstance(quem, str) and re.fullmatch(r"[0-9a-f]{64}", quem):
                self._enfileira("vitoria", quem)

    def _enfileira(self, tipo, quem):
        with self.vez:
            if self.total >= MAX_FILA:
                return print("Contas: fila cheia, uma gravação ficou de fora", flush=True)
            self.fila.setdefault((tipo, quem), deque()).append(secrets.token_hex(16))
            self.total += 1
            if not self.operario:
                self.operario = threading.Thread(target=self._trabalha, daemon=True)
                self.operario.start()
            self.vez.notify_all()

    def _trabalha(self):
        pausa = PAUSA
        while True:
            with self.vez:
                while not self.fila:
                    self.vez.wait()
                chave = next(iter(self.fila))
                marca = self.fila[chave][0]
            fez = True
            try:
                self._vitoria(chave[1], marca) if chave[0] == "vitoria" else self._limpa(chave[1])
            except SemConta:
                pass  # apagada: não há onde somar
            except ForaDoAr:
                fez = False
            except Exception as x:  # o operário não pode parar
                print("Contas: uma gravação falhou", type(x).__name__, flush=True)
            with self.vez:
                marcas = self.fila.get(chave)
                if marcas and marcas[0] == marca:  # apagar a conta pode ter esvaziado a fila dela
                    if fez:
                        marcas.popleft()
                        self.total -= 1
                    if not marcas:
                        del self.fila[chave]
                    else:
                        self.fila.move_to_end(chave)  # uma linha com problema não segura as outras
                self.vez.notify_all()
            if fez:
                pausa = PAUSA
            else:
                time.sleep(pausa)
                pausa = min(MAIOR_PAUSA, pausa * 2)

    def _vitoria(self, quem, marca):
        def mais_uma(d):
            d["vitorias"] += 1
        try:
            self._muda(quem, mais_uma, marca)
        except SemConta:
            self._meu(quem)
            self._muda(quem, mais_uma, marca)

    def _limpa(self, quem):
        """Tira das listas dos outros quem apagou a conta."""
        for campo in ("amigos", "pedidos"):
            while True:
                linhas = self.contas._tabela("GET", {"id": "like.social:*", "perfil": "cs." + json.dumps({campo: [quem]}), "select": "id", "limit": "100"}) or []
                for linha in linhas:
                    try:
                        self._muda(linha["id"].removeprefix("social:"), _sem(quem, campo))
                    except SemConta:
                        pass
                if len(linhas) < 100:
                    break

    def espera(self, segundos=5):
        """Para os testes: verdadeiro quando a fila esvaziou."""
        with self.vez:
            return self.vez.wait_for(lambda: not self.fila, segundos)

    def apaga_conta(self, quem):
        """Apaga a conta e tudo o que é dela de uma vez só: ou vai tudo, ou nada."""
        codigos = self.contas._tabela("GET", {"id": "like.codigo:*", "perfil": "cs." + json.dumps({"conta": quem}), "select": "id"}) or []
        self._apaga(quem, "social:" + quem, *(c["id"] for c in codigos))
        with self.vez:
            self.total -= len(self.fila.pop(("vitoria", quem), ()))
        with self.trava:
            for m in (self.abertos, self.convites, self.tentativas, self.contagem):
                m.tira(quem)
            for k in [k for k in self.chamadas.d if quem in k]:
                self.chamadas.tira(k)
            for _, lista in self.convites.d.values():
                lista[:] = [c for c in lista if c["de"] != quem]
        self._enfileira("limpa", quem)

    # ---------- As telas ----------
    def atende(self, rota, quem, d=None):
        """`d` é o corpo de um POST já conferido, ou None em um GET. Devolve a resposta; quem não pode recebe Recusa."""
        if d is None:
            return self._lista_tudo(quem) if rota == "amigos" else self._novidades(quem)
        if rota == "amigos/pedir":
            return self._pedir(quem, d["codigo"])
        if not isinstance(d["id"], str) or not re.fullmatch(r"[0-9a-f]{16}", d["id"]):
            raise ValueError
        if rota == "amigos/chamar":
            return self._chamar(quem, d["id"], d["sala"])
        return {"amigos/aceitar": self._aceitar, "amigos/recusar": self._recusar, "amigos/tirar": self._tirar}[rota](quem, d["id"])

    @staticmethod
    def _acha(lista, id_):
        return next((x for x in lista if x.startswith(id_)), None)

    def _lista_tudo(self, quem):
        meu = self._meu(quem)
        pessoas = self._varias([quem, *meu["amigos"], *meu["pedidos"]], "nome,emblema:perfil->>emblema,cor:perfil->>cor")
        if quem not in pessoas:
            raise SemConta
        sociais = self._varias(["social:" + x for x in meu["amigos"]], "amigos:perfil->amigos,vitorias:perfil->vitorias")
        com = [x for x in meu["amigos"] if x in pessoas and quem in _lista(sociais.get("social:" + x, {}).get("amigos"))]
        with self.trava:
            aqui = {x for x in com if self.abertos.le(x)}
        amigos = [{**_pessoa(x, pessoas[x]), "vitorias": _vitorias(sociais["social:" + x]["vitorias"]), "aqui": x in aqui} for x in com]
        mortas = {x for x in meu["amigos"] + meu["pedidos"] if x not in pessoas}
        if mortas:  # contas apagadas que a limpeza não alcançou
            try:
                self._muda(quem, lambda d: d.update({c: [x for x in d[c] if x not in mortas] for c in ("amigos", "pedidos")}))
            except ForaDoAr:
                pass
        return {"codigo": meu["codigo"], "eu": {**_pessoa(quem, pessoas[quem]), "vitorias": meu["vitorias"]},
                "amigos": sorted(amigos, key=lambda a: (-a["vitorias"], a["nome"].lower())),
                "pedidos": [_pessoa(x, pessoas[x]) for x in meu["pedidos"] if x in pessoas and x not in com]}

    def _pedir(self, quem, codigo):
        if not isinstance(codigo, str) or len(codigo) > 40:
            raise ValueError
        with self.trava:
            horas = [x for x in self.tentativas.le(quem, []) if agora() - x < JANELA]
            if len(horas) >= TENTATIVAS:
                raise Recusa("Foram muitas tentativas. Espere alguns minutos.", 429)
            self.tentativas.poe(quem, horas + [agora()])
        errado = Recusa("Não achei ninguém com esse código.", 404)
        codigo, meu = codigo.strip().upper(), self._meu(quem)
        if codigo == meu["codigo"]:
            raise Recusa("Esse é o seu próprio código.", 400)
        if not re.fullmatch(f"[{LETRAS}]{{8}}", codigo):
            raise errado
        dona = self._varias(["codigo:" + codigo], "conta:perfil->>conta").get("codigo:" + codigo, {}).get("conta")
        if not dona or dona == quem:
            raise errado
        linhas = self._varias([dona, "social:" + dona], "nome,codigo:perfil->>codigo,amigos:perfil->amigos")
        dele = linhas.get("social:" + dona)
        if dona not in linhas or not dele or dele["codigo"] != codigo:
            raise errado
        nome = _pessoa(dona, linhas[dona])["nome"]
        if dona in meu["amigos"] and quem in _lista(dele["amigos"]):
            return {"ok": True, "nome": nome, "amigos": True}
        if dona not in meu["pedidos"]:
            if len(meu["amigos"]) >= MAX_AMIGOS and dona not in meu["amigos"]:
                raise Recusa("Sua lista de amigos está cheia.", 409)

            def pede(d):
                if quem not in d["pedidos"]:
                    if len(d["pedidos"]) >= MAX_PEDIDOS:
                        raise Recusa("Essa pessoa já tem pedidos demais esperando.", 409)
                    d["pedidos"].append(quem)
            try:
                self._muda(dona, pede)
            except SemConta:
                raise errado from None
            # Os dois pediram ao mesmo tempo? Quem gravou por último enxerga o pedido do outro aqui
            if dona not in self._meu(quem)["pedidos"]:
                return {"ok": True, "nome": nome, "amigos": False}
        self._vira_amigo(quem, dona)
        return {"ok": True, "nome": nome, "amigos": True}

    def _vira_amigo(self, quem, outro):
        """Aceita o pedido de `outro`. A lista dele vem antes: se parar no meio, o pedido continua aqui e dá para repetir."""
        def entra(x, texto):
            def faz(d):
                _sem(x, "pedidos")(d)
                if x not in d["amigos"]:
                    if len(d["amigos"]) >= MAX_AMIGOS:
                        raise Recusa(texto, 409)
                    d["amigos"].append(x)
            return faz
        meu = self._meu(quem)
        if outro not in meu["amigos"] and len(meu["amigos"]) >= MAX_AMIGOS:
            raise Recusa("Sua lista de amigos está cheia.", 409)
        try:
            self._muda(outro, entra(quem, "A lista de amigos dessa pessoa está cheia."))
        except SemConta:
            self._muda(quem, _sem(outro, "pedidos"))
            raise Recusa("Essa conta não existe mais.", 404) from None
        self._muda(quem, entra(outro, "Sua lista de amigos está cheia."))

    def _sao_amigos(self, quem, outro):
        """`outro` já está na lista de `quem`. Falta ver o outro lado."""
        return quem in _lista(self._varias(["social:" + outro], "amigos:perfil->amigos").get("social:" + outro, {}).get("amigos"))

    def _aceitar(self, quem, id_):
        meu = self._meu(quem)
        outro = self._acha(meu["pedidos"], id_)
        if outro:
            self._vira_amigo(quem, outro)
            return {"ok": True}
        outro = self._acha(meu["amigos"], id_)
        if outro and self._sao_amigos(quem, outro):  # tocou duas vezes
            return {"ok": True}
        raise Recusa("Esse pedido não existe mais.", 404)

    def _recusar(self, quem, id_):
        outro = self._acha(self._meu(quem)["pedidos"], id_)
        if outro:
            self._muda(quem, _sem(outro, "pedidos"))
        return {"ok": True}

    def _tirar(self, quem, id_):
        outro = self._acha(self._meu(quem)["amigos"], id_)
        if outro:
            try:
                self._muda(outro, _sem(quem, "amigos"))
            except SemConta:
                pass
            self._muda(quem, _sem(outro, "amigos"))
            with self.trava:
                for para, de in ((quem, outro), (outro, quem)):
                    lista = self.convites.le(para, [])
                    lista[:] = [c for c in lista if c["de"] != de]
        return {"ok": True}

    def _chamar(self, quem, id_, sala):
        if not isinstance(sala, str) or len(sala) > 20:
            raise ValueError
        sala = sala.strip().upper()
        outro = self._acha(self._meu(quem)["amigos"], id_)
        if not outro or not self._sao_amigos(quem, outro):
            raise Recusa("Essa pessoa não está na sua lista de amigos.", 404)
        if not re.fullmatch(r"[A-Z0-9]{3,10}", sala) or not self.contas.sala_aberta(sala):
            raise Recusa("Essa sala não está mais aberta.", 404)
        nome = _pessoa(quem, self.contas._le(quem))["nome"] or "Alguém"
        with self.trava:
            if self.chamadas.le((quem, outro)):
                raise Recusa("Você acabou de chamar. Espere um pouco.", 429)
            self.chamadas.poe((quem, outro), True)
            self.ultimo = max(self.ultimo + 1, int(time.time() * 1000))  # continua crescendo depois que o site reinicia
            # Chamar de novo troca o convite anterior da mesma pessoa
            lista = [c for c in self.convites.le(outro, []) if c["de"] != quem] + [{"n": self.ultimo, "de": quem, "nome": nome, "sala": sala, "em": agora()}]
            self.convites.poe(outro, lista[-MAX_CONVITES:])
            return {"ok": True, "aqui": bool(self.abertos.le(outro))}

    def _novidades(self, quem):
        """O navegador pergunta a cada 20 segundos, então quase sempre responde só com a memória."""
        with self.trava:
            self.abertos.poe(quem, True)
            lista = self.convites.le(quem, [])
            self.convites.tira(quem)
            contagem = self.contagem.le(quem)
            if not contagem:
                self.contagem.poe(quem, (-1, 0))  # com o banco fora, também só tenta de novo daqui a cinco minutos
        if not contagem:
            try:
                self._social(quem)
            except (SemConta, ForaDoAr):  # quem nunca usou os amigos ainda não tem a linha
                pass
            with self.trava:
                contagem = self.contagem.le(quem)
        convites = [{"n": c["n"], "id": c["de"][:16], "nome": c["nome"], "sala": c["sala"]} for c in lista
                    if agora() - c["em"] < VALE_CONVITE and self.contas.sala_aberta(c["sala"])]
        return {"convites": convites, "pedidos": contagem[1] if contagem else 0}
