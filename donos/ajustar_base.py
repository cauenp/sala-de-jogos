"""Corrige idades, posições e níveis de base2.json sem mudar a ordem dos jogadores (as carreiras salvas apontam para a posição na lista).
Uso: python ajustar_base.py Jogadores-Mundial.csv player_profiles.csv player_market_value.csv valores_2026.csv
O último é huggingface.co/datasets/minmaxxxer/transfermarkt-player-market-values-2026-11 (CC BY 4.0). Os dois do meio são de github.com/salimt/football-datasets (perfis públicos do Transfermarkt). Daqui saem nascimento, posição e valor de mercado.
O nível é conta própria: inverte a fórmula de preço do jogo com o valor real e a idade. Não usa notas de outros jogos."""
import csv, json, math, os, re, sys, unicodedata, hashlib
from collections import defaultdict, Counter
from difflib import SequenceMatcher
from montar_base import CRAQUES, PAIS_EN
AQUI = os.path.dirname(os.path.abspath(__file__))
norma = lambda s: re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', unicodedata.normalize('NFD', (s or '').translate(str.maketrans({'ø': 'o', 'Ø': 'O', 'ı': 'i', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'ð': 'd', 'ß': 'ss', 'æ': 'ae', "'": ''}))).encode('ascii', 'ignore').decode().lower())).strip()
VAZIAS = set('fc cf sc ec ac afc cd ca de do da la el club clube sport sports sv fsv tsg vfl vfb as ss us rc saf futebol atletico football association esporte esportivo real regatas united city sad sociedade porto s a f 1 04 05 07 29 1899 1907 1909 1913'.split())
palavras = lambda c: set(w for w in norma(re.sub(r'\([^)]*\)|-[A-Z]{2}$', '', c)).split() if w not in VAZIAS) or set(norma(c).split())
sorte = lambda s, n: int(hashlib.md5(s.encode()).hexdigest()[:8], 16) % n
lim = lambda v, a, b: max(a, min(b, v))
PAIS = dict(PAIS_EN, **{'Inglaterra': 'England', 'Países Baixos': 'Netherlands', 'Turquia': 'Turkey', 'Bélgica': 'Belgium', 'Egito': 'Egypt', 'Marrocos': 'Morocco', 'África do Sul': 'South Africa'})

def perfis(arqP, arqV, arqN):
    val, T = {}, defaultdict(list)
    for l in csv.DictReader(open(arqV)):
        if l['value'] and (l['player_id'] not in val or l['date_unix'] > val[l['player_id']][0]): val[l['player_id']] = (l['date_unix'], float(l['value']))
    for l in csv.DictReader(open(arqP, encoding='utf-8')):
        a = l['date_of_birth'][:4]
        if not a.isdigit() or int(a) < 1980 or l['date_of_death'].strip(): continue
        nome = re.sub(r' \(\d+\)$', '', l['player_name']); d, v = val.get(l['player_id'], ('', 0)); casa = l['name_in_home_country']
        x = dict(id=l['player_id'], nome=norma(nome), cheio=set(norma(casa + ' ' + nome).split()), ano=int(a), mes=int(l['date_of_birth'][5:7]), v=v, vd=d, nac=l['citizenship'].split('  ')[0],
                 pos=next((p for k, p in {'Goalkeeper': 'G', 'Defender': 'D', 'Midfield': 'M', 'Attack': 'A'}.items() if (l['position'] or l['main_position']).startswith(k)), ''), nacs=l['citizenship'],
                 pc=palavras(' '.join(l[k] or '' for k in ('current_club_name', 'on_loan_from_club_name', 'second_club_name'))), apos=l['current_club_name'] in ('Retired', 'Career break'))
        for n in {norma(nome), norma(casa)} - {''}: T[n].append(x)
    # lista de novembro de 2026: clube e valor mais novos que os de cima
    for l in csv.DictReader(open(arqN, encoding='utf-8')):
        a = l['date_of_birth'][:4]
        if not a.isdigit(): continue
        nome = norma(l['name']); velho = next((x for x in T.get(nome, []) if x['id'] == l['player_id']), None)
        pos = {'Goalkeeper': 'G', 'Defender': 'D', 'Midfield': 'M', 'Midfielder': 'M', 'Striker': 'A', 'Attack': 'A'}.get(l['position_group'], '')
        novo = dict(id=l['player_id'], ano=int(a), mes=int(l['date_of_birth'][5:7]), v=float(l['market_value_eur'] or 0), vd='2026-11', pos=pos or (velho or {}).get('pos', ''), nac=l['nationality'], nacs=l['nationality'] + ' ' + l['second_nationality'], pc=palavras(l['club']) | (velho or {}).get('pc', set()), apos=False)
        if velho: velho.update(novo)
        else: T[nome].append(dict(novo, nome=nome, cheio=set(nome.split())))
    return T
nivelDe = lambda eur: 70 + math.log(max(eur, 1) * 6 / 1000 / 9000) / 0.218

def cruzar(b, T, V):
    J, r = b['jogadores'], {}; CL = [(palavras(c['nome']), c) for c in b['clubes']]
    for i, (nome, ci, p, ov, idade, mk, nac) in enumerate(J):
        pc, c = CL[ci]; n = norma(nome); L = list({x['id']: x for x in T.get(n, [])}.values()); curto = ' ' not in n
        if not L: continue
        def nota(x):
            s = (10 if pc & x['pc'] else 0) - (9 if x['apos'] else 0) - (2 if x['vd'] < '2024' else 0) - max(0, 1986 - x['ano']) * 1.5
            s += 3 if x['pos'] == p else 0 if not x['pos'] else -12 if (p == 'G') != (x['pos'] == 'G') else -1 if mk & 1 else -5 if {p, x['pos']} == {'D', 'A'} else -2.5
            if PAIS.get(c['pais'], '-') in x['nacs']: s += 3
            elif c['nivel'] >= 3: s -= 6
            if x['v']: s -= max(0, abs(nivelDe(x['v']) - c['forca']) - 9) * 0.35
            if i in V and x['v']: s += 2 if abs(math.log(V[i] / x['v'])) < 0.8 else 0
            if not mk & 2 and abs(x['ano'] - (2026 - idade)) <= 1: s += 2.5
            return s
        L.sort(key=nota, reverse=True); a = nota(L[0]); folga = a - (nota(L[1]) if len(L) > 1 else -99)
        if a >= 9 and folga >= 3 or a >= (5 if curto else 3) and folga >= (6 if curto else 3) or not curto and len(L) == 1 and L[0]['v'] >= 3e6 and (p == 'G') == (L[0]['pos'] == 'G'): r[i] = (L[0], bool(pc & L[0]['pc']))
    # nome escrito de outro jeito, dentro do mesmo clube
    por, usados = defaultdict(dict), {x['id'] for x, _ in r.values()}
    for L in T.values():
        for x in L:
            if not x['apos']:
                for w in x['pc']: por[w][x['id']] = x
    for i, (nome, ci, p, ov, idade, mk, nac) in enumerate(J):
        if i in r: continue
        pc, c = CL[ci]; a = norma(nome).split(); cand = []
        if not a: continue
        for x in {k: v for w in pc for k, v in por.get(w, {}).items()}.values():
            q = x['nome'].split()
            if x['id'] in usados or not q or len(pc & x['pc']) < min(len(pc), len(x['pc'])) or x['pos'] and (p == 'G') != (x['pos'] == 'G'): continue
            A, Q = set(a), set(q); junto = A & Q
            if len(junto) > 1 and (A <= x['cheio'] or Q <= A): s = 0.95
            elif junto and A <= x['cheio'] and len(max(junto, key=len)) > 4 and c['nivel'] < 3: s = 0.88
            elif len(a) > 1 and len(q) > 1 and a[-1] == q[-1] and a[0][0] == q[0][0] and SequenceMatcher(None, a[0], q[0]).ratio() > 0.6: s = 0.87
            else: s = SequenceMatcher(None, ' '.join(a), ' '.join(q)).ratio() if len(a) > 1 else 0
            if s > 0.86: cand.append((s + (0.05 if x['pos'] == p else 0), x['v'], x))
        cand.sort(key=lambda t: (-t[0], -t[1]))
        if cand and (len(cand) == 1 or cand[0][0] - cand[1][0] > 0.04): r[i] = (cand[0][2], True); usados.add(cand[0][2]['id'])
    return r

def principal(arqE, arqP, arqV, arqN):
    cam = os.path.join(AQUI, 'base2.json'); b = json.load(open(cam, encoding='utf-8')); J, C = b['jogadores'], b['clubes']; rel = Counter()
    # valor de mercado do arquivo de elencos, pelo nome e clube
    vs = defaultdict(dict)
    for l in csv.DictReader(open(arqE, encoding='utf-8-sig'), delimiter=';'):
        if l['Valor de mercado (EUR)'].strip(): vs[norma(l['Jogador'])][norma(l['Onde joga'])] = float(l['Valor de mercado (EUR)'])
    apelido = {'vasco da gama': 'vasco', 'athletic': 'athletic club', 'operario': 'operario pr'}; V = {}
    for i, j in enumerate(J):
        d = vs.get(norma(j[0]), {}); c = norma(C[j[1]]['nome']); v = d.get(c) or d.get(apelido.get(c, '-'))
        if v: V[i] = v
    r = cruzar(b, perfis(arqP, arqV, arqN), V); CR = {norma(n): (int(o), int(a)) for n, o, a in (c.split('|') for c in CRAQUES)}
    antes = [list(j) for j in J]; niv = {}; por = defaultdict(list)
    for i, j in enumerate(J): por[j[1]].append(i)
    for i, j in enumerate(J):
        c = C[j[1]]; x, mesmo = r.get(i, (None, False)); idade, fixo = j[4], not j[5] & 2
        cq = CR.get(norma(j[0])); eCraque = bool(cq and cq[0] == j[3] and cq[0] - c['forca'] <= 16 and 2026 - cq[1] == idade and fixo)
        if x and not eCraque:
            nova = 2026 - x['ano']
            if not fixo or mesmo or abs(nova - idade) <= 1: rel['idades corrigidas' if nova != idade else 'idades confirmadas'] += 1; idade = nova; fixo = True
            if j[5] & 1 and x['pos']: j[2] = x['pos']; j[5] &= ~1; rel['posições corrigidas'] += 1
            if not j[6]: j[6] = x['nac']
        if not fixo and i not in V: # sem registro em lugar nenhum: é garoto que acabou de subir
            idade = 17 + sorte(j[0] + 'jovem', 5) if c['nivel'] < 3 else idade; rel['sem registro, tratados como jovens'] += c['nivel'] < 3
        if fixo and not eCraque and not (x and (mesmo or abs(2026 - x['ano'] - idade) <= 1)): # idade de outra pessoa com o mesmo nome
            if idade >= 33 and i in V and nivelDe(V[i] / (0.5 if idade < 35 else 0.3)) > c['forca'] + 2 or idade > 41 or idade > 39 and i in V: idade = 24 + sorte(j[0], 5); fixo = False; rel['idades absurdas descartadas'] += 1
        j[4] = idade; j[5] = (j[5] & 1) | (0 if fixo else 2)
        v = V.get(i) or (x and x['vd'] >= '2024-06' and x['v']) or 0
        if v:
            fa = 1.6 if idade <= 18 else 1.5 if idade <= 21 else 1.3 if idade <= 24 else 1.1 if idade <= 28 else 0.8 if idade <= 30 else 0.5 if idade <= 32 else 0.3
            pot = 1 + max(0, 24 - idade) * 1.4 * 0.05 if idade < 24 else 1
            niv[i] = nivelDe(v / fa / pot) - (1.5 if idade <= 19 else 0) - {'ENG1': 1.2, 'ENG2': 0.6, 'MLS1': 1.5}.get(c['liga'], 0) # ligas em que o mesmo jogador custa mais caro
        if eCraque: niv[i] = cq[0] if idade > 32 or not v else cq[0] * 0.65 + niv[i] * 0.35
    for c, js in por.items():
        f = C[c]['forca']; com = [i for i in js if i in niv]
        if len(com) < 9: # clube sem valores suficientes: segue a avaliação antiga, com os garotos abaixo
            for i in js:
                j = J[i]; o = niv[i] * 0.5 + j[3] * 0.5 if i in niv else j[3] - (4 if j[5] & 2 and C[c]['nivel'] < 3 else 0); j[3] = round(lim(o, 35, 94))
        else:
            for i in js:
                j = J[i]; o = niv[i] if i in niv else min(j[3], f - 7) - max(0, 21 - j[4]) * 1.2 - (3 if j[5] & 2 else 0); j[3] = round(lim(o, 35, 94))
        # força do clube: média do time titular
        t = {'G': 1, 'D': 4, 'M': 3, 'A': 3}; XI = [o for p, n in t.items() for o in sorted((J[i][3] for i in js if J[i][2] == p), reverse=True)[:n]]
        if XI and len(com) >= 9: C[c]['forca'] = round(sum(XI) / len(XI))
    b['corrigida'] = '2026-12-29'; b['relatorio'].update(rel); json.dump(b, open(cam, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(dict(rel), 'com valor', len(niv), 'idade real', sum(not j[5] & 2 for j in J), len(J)); return antes, b
if __name__ == '__main__': principal(*sys.argv[1:5])
