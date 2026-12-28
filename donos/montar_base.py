"""Monta base.json do Donos da Bola a partir de um CSV de elencos (separado por ;).
Uso: python montar_base.py Jogadores-Mundial.csv people.csv Jogadores-Serie-C-e-D-2026.xlsx (precisa do openpyxl)
Gera base2.json. O base.json antigo fica: as carreiras criadas com ele apontam para os jogadores pela posição na lista.
people.csv: registro aberto Reep (CC0), github.com/withqwerty/reep, de onde vêm nascimento, nacionalidade e posição
Usa só nome, clube, divisão, posição e situação. Força, idade e preço são avaliação própria do jogo."""
import os, csv, sys, json, re, unicodedata, hashlib
from collections import defaultdict, Counter

norma = lambda s: re.sub(r'[^a-z0-9 ]', '', unicodedata.normalize('NFD', s.replace('ø','o').replace('Ø','O').replace('ı','i')).encode('ascii', 'ignore').decode().lower()).strip()
sorte = lambda s, n=1000: int(hashlib.md5(s.encode()).hexdigest()[:8], 16) % n

# Força média do time titular (1 a 99), opinião de quem fez o jogo.
FORCA = {}
def f(txt):
    for p in txt.split(','):
        n, v = p.rsplit(':', 1); FORCA[n.strip()] = int(v)
f("Flamengo:80,Palmeiras:80,Cruzeiro:77,Fluminense:75,Bahia:75,Botafogo:73,Corinthians:75,São Paulo:74,Santos:74,Grêmio:74,Internacional:73,Atlético Mineiro:75,Vasco da Gama:74,Red Bull Bragantino:73,Athletico Paranaense:73,Fortaleza:71,Vitória:70,Mirassol:72,Coritiba:70,Juventude:68,Novorizontino:68,Vila Nova:67")
f("Ceará:69,Sport:67,Remo:67,Chapecoense:67,Goiás:67,Criciúma:67,Cuiabá:66,Atlético Goianiense:66,CRB:65,Operário:65,Athletic:64,Náutico:65,Botafogo-SP:63,São Bernardo:64,Ferroviária:63,Inter de Limeira:63,Maringá:63,Santa Cruz:63")
f("América-MG:65,Avaí:65,Ponte Preta:63,Londrina:63,Guarani:62,Paysandu:62,Figueirense:61,Volta Redonda:61,Amazonas:60,Ituano:61,Botafogo-PB:60,Caxias:60,Brusque:60,ABC-RN:59,ASA-AL:59,Gama-DF:58,Uberlândia-MG:59,Nacional-AM:57,Goiatuba-GO:57")
f("América-RN:58,CSA-AL:58,Sampaio Corrêa-MA:57,Portuguesa-SP:58,Brasil-RS:57,Joinville-SC:57,Retrô-PE:57,Confiança:58,Itabaiana:57,Manaus-AM:56,Ferroviário-CE:57,Treze-PB:56,XV de Piracicaba-SP:56,Brasiliense-DF:56,Água Santa-SP:57,Noroeste-SP:57")
f("Arsenal FC:88,Manchester City:88,Liverpool FC:87,Chelsea FC:86,Manchester United:84,Tottenham Hotspur:82,Newcastle United:83,Aston Villa:83,Nottingham Forest:80,Brighton & Hove Albion:81,Crystal Palace:80,AFC Bournemouth:80,Brentford FC:79,Fulham FC:79,Everton FC:79,Leeds United:77,Sunderland AFC:78,Coventry City:75,Ipswich Town:75,Hull City:74")
f("West Ham United:76,Wolverhampton Wanderers:75,Burnley:75,Southampton:74,Middlesbrough:73,Birmingham City:72,Sheffield United:72,Norwich City:71,Wrexham:71,West Bromwich Albion:71,Watford:71,Lincoln City:67,Bolton Wanderers:68")
f("Real Madrid:89,FC Barcelona:89,Atlético de Madrid:85,Athletic Bilbao:81,Villarreal CF:82,Real Betis Balompié:81,Real Sociedad:80,Celta de Vigo:78,Valencia CF:77,Sevilla FC:77,CA Osasuna:77,Rayo Vallecano:77,RCD Espanyol Barcelona:77,Getafe CF:76,Deportivo Alavés:75,Levante UD:74,Elche CF:75,Racing Santander:73,Deportivo A Coruña:73,Málaga CF:71,Girona:75,Mallorca:75,Las Palmas:72,Oviedo:72,Almería:72,Real Sociedad B:65,Celta Fortuna:65")
f("Inter Milan:86,SSC Napoli:85,Juventus FC:83,AC Milan:84,AS Roma:83,Atalanta BC:82,Como 1907:82,Bologna FC 1909:80,SS Lazio:79,ACF Fiorentina:79,Torino FC:77,Udinese Calcio:77,Genoa CFC:76,US Sassuolo:76,Cagliari Calcio:75,Parma Calcio 1913:75,US Lecce:73,AC Monza:73,Venezia FC:73,Frosinone Calcio:72,Hellas Verona:72,Cremonese:72,Pisa:71,Palermo:71,Sampdoria:70,Empoli:70")
f("FC Bayern Munich:89,Borussia Dortmund:83,Bayer 04 Leverkusen:83,RB Leipzig:83,VfB Stuttgart:81,Eintracht Frankfurt:80,TSG 1899 Hoffenheim:79,SC Freiburg:79,1.FSV Mainz 05:77,Borussia Mönchengladbach:77,1.FC Köln:76,SV Werder Bremen:76,FC Augsburg:76,1.FC Union Berlin:76,Hamburger SV:76,FC Schalke 04:74,SV 07 Elversberg:71,SC Paderborn 07:71,VfL Wolfsburg:74,FC St. Pauli:73,1. FC Heidenheim:71,Hertha BSC:71,Hannover 96:70")
f("Paris Saint-Germain:89,Olympique Marseille:81,AS Monaco:81,LOSC Lille:80,Olympique Lyon:80,RC Lens:80,RC Strasbourg Alsace:80,Stade Rennais FC:79,OGC Nice:76,FC Toulouse:76,Paris FC:76,Stade Brestois 29:75,FC Lorient:74,Angers SCO:73,Le Havre AC:73,AJ Auxerre:73,ESTAC Troyes:71,Le Mans FC:70,Nantes:71,Metz:70,Saint-Étienne:71,Montpellier:69,Reims:70")
f("Porto:82,Sporting CP:83,Benfica:83,Braga:78,Vitória de Guimarães:74,Famalicão:74,Gil Vicente:73,Moreirense:71,Estoril Praia:71,Rio Ave:71,Arouca:70,Benfica B:66,Porto B:65,Sporting CP B:65")
f("River Plate:77,Boca Juniors:77,Racing:75,Estudiantes (LP):75,Vélez Sarsfield:74,Rosario Central:75,Independiente:73,Lanús:73,Talleres (C):72,Argentinos Juniors:73,San Lorenzo:71,Huracán:71,Independiente Rivadavia:71,Belgrano:71,Platense:70,Defensa y Justicia:71,Estudiantes (RC):66,Gimnasia y Esgrima (M):67")
f("Al-Hilal:81,Al-Nassr:80,Al-Ahli:79,Al-Ittihad:79,Al-Qadsiah:76,Neom:74,Al-Ettifaq:72,Al-Shabab:71,Al-Taawoun:71,Al-Diriyah:71")
f("Inter Miami CF:77,Los Angeles FC:75,Vancouver Whitecaps FC:74,FC Cincinnati:74,Philadelphia Union:73,San Diego FC:73,Seattle Sounders FC:73,Columbus Crew:73,New York City FC:73,Charlotte FC:73,LA Galaxy:71")
f("Toluca:75,Cruz Azul:76,Club América:76,Monterrey:76,Tigres:76,Guadalajara:74,Pachuca:73,León:72,Pumas:72")
f("Peñarol:71,Nacional (Uruguai):71,Colo-Colo:71,Universidad de Chile:71,Universidad Católica:70,Coquimbo Unido:69,Atlético Nacional:72,Junior Barranquilla:71,América de Cali:70,Millonarios:70,Santa Fe:69,Independiente Medellín:70,LDU Quito:72,Independiente del Valle:73,Barcelona SC:69,Olimpia:69,Cerro Porteño:70,Libertad:69,Universitario:70,Alianza Lima:69,Sporting Cristal:68,Bolívar:68,The Strongest:66,Always Ready:66,Carabobo:64,Caracas:63")
f("PSV:81,Ajax:79,Feyenoord:79,AZ:76,Twente:76,NEC:75,Galatasaray:82,Fenerbahçe:81,Besiktas:77,Trabzonspor:77,Club Brugge:80,Union St. Gilloise:78,Anderlecht:75,Gent:75,Celtic:76,Rangers:75,Hearts:73,Olympiacos:79,AEK Atenas:77,Panathinaikos:76,Bodø/Glimt:78,Viking:72,Brann:73,FC Copenhagen:77,Midtjylland:77,Nordsjaelland:73,Red Bull Salzburg:76,LASK:71,Shakhtar Donetsk:77,Dynamo Kyiv:74")
f("Al Ahly:73,Pyramids:73,Zamalek:70,Mamelodi Sundowns:73,Orlando Pirates:70,Kaizer Chiefs:67,Wydad Casablanca:70,Raja Casablanca:69,Berkane:71,Espérance Tunis:70,Club Africain:67,Petro de Luanda:65,Wiliete:60,Al Sadd:72,Al-Duhail:72,Al-Gharafa:69,Al Ain:73,Shabab Al Ahli:72,Al Wasl:70,Kashima Antlers:72,Vissel Kobe:72,Kashiwa Reysol:71,Jeonbuk Hyundai:71,Ulsan HD:70,Shanghai Port:70,Beijing Guoan:68,Melbourne City:66,Sydney FC:66,Newcastle Jets:65,Auckland City:55,Alajuelense:65,Saprissa:65")
PADRAO = {'Série D':54,'Série C':59,'Série B':64,'Série A':71,'EFL Championship':70,'Segunda División':69,'Serie B':68,'2. Bundesliga':69,'Ligue 2':67,'Liga Portugal 2':64,'Primeira Liga':69,'Argentine Primera División':69,'Saudi Pro League':69,'Major League Soccer':70,'México':70,'Japão':69,'Coreia do Sul':69,'Bolívia':63,'Venezuela':61,'Peru':64,'Equador':66,'Paraguai':64,'Uruguai':66,'Chile':67,'Colômbia':67}

# Craques: nome|nível|ano de nascimento. Avaliação própria, não vem de outro jogo.
CRAQUES = """Lamine Yamal|92|2007;Kylian Mbappé|92|1998;Vinicius Junior|89|2000;Jude Bellingham|90|2003;Pedri|91|2002;Raphinha|89|1996;Erling Haaland|92|2000;Michael Olise|90|2001;Harry Kane|90|1993;Jamal Musiala|88|2003;Florian Wirtz|87|2003;Ousmane Dembélé|91|1997;Vitinha|91|2000;João Neves|88|2004;Khvicha Kvaratskhelia|89|2001;Désiré Doué|88|2005;Nuno Mendes|88|2002;Achraf Hakimi|90|1998;Willian Pacho|86|2001;Marquinhos|85|1994;Bradley Barcola|85|2002;Declan Rice|89|1999;Bukayo Saka|89|2001;William Saliba|88|2001;Gabriel|88|1997;Martin Ødegaard|86|1998;David Raya|87|1995;Viktor Gyökeres|85|1998;Eberechi Eze|86|1998;Martín Zubimendi|86|1999;Jurriën Timber|85|2001;Kai Havertz|83|1999;Mohamed Salah|85|1992;Virgil van Dijk|87|1991;Alisson|87|1992;Alexander Isak|87|1999;Hugo Ekitike|86|2002;Dominik Szoboszlai|87|2000;Ryan Gravenberch|86|2002;Alexis Mac Allister|85|1998;Rodri|89|1996;Phil Foden|86|2000;Gianluigi Donnarumma|89|1999;Ruben Dias|86|1997;Jérémy Doku|86|2002;Rayan Cherki|86|2003;Joško Gvardiol|85|2002;Cole Palmer|88|2002;Moises Caicedo|88|2001;Enzo Fernández|87|2001;João Pedro|85|2001;Reece James|85|1999;Marc Cucurella|84|1998;Estêvão|85|2007;Bruno Fernandes|88|1994;Bryan Mbeumo|85|1999;Matheus Cunha|85|1999;Benjamin Sesko|82|2003;Bruno Guimarães|87|1997;Sandro Tonali|86|2000;Anthony Gordon|84|2001;Morgan Rogers|85|2002;Ollie Watkins|83|1995;Emiliano Martínez|85|1992;Thibaut Courtois|89|1992;Federico Valverde|89|1998;Aurélien Tchouaméni|86|2000;Eduardo Camavinga|84|2002;Arda Güler|86|2005;Rodrygo|85|2001;Antonio Rüdiger|84|1993;Éder Militão|86|1998;Trent Alexander-Arnold|86|1998;Franco Mastantuono|81|2007;Endrick|83|2006;Dean Huijsen|84|2005;Robert Lewandowski|84|1988;Frenkie de Jong|87|1997;Gavi|83|2004;Fermín López|86|2003;Dani Olmo|85|1998;Pau Cubarsí|86|2007;Joan García|87|2001;Jules Koundé|86|1998;Alejandro Balde|84|2003;Marcus Rashford|84|1997;Ferran Torres|84|2000;Julián Álvarez|88|2000;Antoine Griezmann|82|1991;Jan Oblak|87|1993;Pablo Barrios|84|2003;Alexander Sørloth|83|1995;Nico Williams|86|2002;Unai Simón|85|1997;Isco|82|1992;Antony|83|2000;Mikel Oyarzabal|85|1997;Lautaro Martínez|89|1997;Marcus Thuram|86|1997;Nicolò Barella|87|1997;Alessandro Bastoni|87|1999;Federico Dimarco|87|1997;Hakan Çalhanoğlu|85|1994;Pio Esposito|81|2005;Scott McTominay|86|1996;Kevin De Bruyne|83|1991;Rasmus Højlund|83|2003;Romelu Lukaku|80|1993;Rafael Leão|86|1999;Christian Pulisic|86|1998;Mike Maignan|87|1995;Luka Modric|81|1985;Adrien Rabiot|84|1995;Kenan Yildiz|86|2005;Dusan Vlahovic|82|2000;Bremer|85|1997;Paulo Dybala|82|1993;Nico Paz|87|2004;Ademola Lookman|85|1997;Moise Kean|83|2000;Joshua Kimmich|88|1995;Dayot Upamecano|87|1998;Luis Díaz|88|1997;Aleksandar Pavlovic|85|2004;Alphonso Davies|84|2000;Manuel Neuer|82|1986;Serhou Guirassy|84|1996;Nico Schlotterbeck|86|1999;Gregor Kobel|86|1997;Karim Adeyemi|82|2002;Patrik Schick|83|1996;Alejandro Grimaldo|84|1995;Yan Diomande|84|2006;Deniz Undav|83|1996;Mason Greenwood|85|2001;Pierre-Emerick Aubameyang|79|1989;Rodrigo Mora|80|2007;Samu Aghehowa|83|2004;Diogo Costa|86|1999;Pedro Gonçalves|84|1998;Francisco Trincão|84|1999;Morten Hjulmand|84|1999;Luis Suárez|80|1997;Vangelis Pavlidis|84|1998;Cristiano Ronaldo|82|1985;João Félix|82|1999;Sadio Mané|81|1992;Kingsley Coman|83|1996;Marcelo Brozovic|80|1992;Karim Benzema|82|1987;Rúben Neves|84|1997;Theo Hernández|84|1997;Darwin Núñez|82|1999;Sergej Milinkovic-Savic|84|1995;Yassine Bono|85|1991;Kalidou Koulibaly|81|1991;Malcom|82|1997;Riyad Mahrez|82|1991;Ivan Toney|83|1996;Franck Kessié|82|1996;Edouard Mendy|82|1992;N'Golo Kanté|81|1991;Fabinho|80|1993;Moussa Diaby|82|1999;Mateo Retegui|83|1999;Lionel Messi|86|1987;Rodrigo De Paul|82|1994;Luis Alberto Suárez|77|1987;Son Heung-min|83|1992;Denis Bouanga|81|1994;Thomas Müller|78|1989;Marco Reus|76|1989;James Rodríguez|77|1991;Victor Osimhen|87|1998;Leroy Sané|83|1996;Mauro Icardi|78|1993;Ilkay Gündogan|79|1990;Ederson|84|1993;Marco Asensio|82|1996;Neymar|80|1992;Gabriel Barbosa|76|1996;Giorgian de Arrascaeta|83|1994;Pedro|82|1997;Bruno Henrique|76|1990;Gerson|80|1997;Jorginho|79|1991;Léo Ortiz|80|1996;Léo Pereira|80|1996;Agustín Rossi|81|1995;Samuel Lino|80|1999;Jorge Carrascal|78|1998;Saúl|77|1994;Erick Pulgar|79|1994;Lucas Paquetá|83|1997;Vitor Roque|81|2005;José Manuel López|81|2000;Andreas Pereira|79|1996;Raphael Veiga|77|1995;Gustavo Gómez|80|1993;Weverton|77|1987;Carlos Miguel|79|1998;Allan|76|2004;Matheus Pereira|82|1996;Kaio Jorge|81|2002;Cássio|77|1987;Fabrício Bruno|79|1996;Memphis Depay|80|1994;Yuri Alberto|79|2001;Hugo Souza|80|1999;Rodrigo Garro|79|1998;Breno Bidon|77|2005;Hulk|77|1986;Everson|78|1990;Guilherme Arana|77|1997;Bernard|74|1992;Lucas Moura|77|1992;Jonathan Calleri|78|1993;Rafael|78|1989;Oscar|75|1991;Marcos Antônio|78|2000;Luciano|76|1993;Philippe Coutinho|77|1992;Pablo Vegetti|76|1988;Léo Jardim|78|1995;Rayan|80|2006;Thiago Silva|77|1984;Jhon Arias|80|1997;Germán Cano|74|1988;PH Ganso|74|1989;Fábio|76|1980;Kevin Serna|77|1997;Matheus Martinelli|78|2001;Everton Ribeiro|75|1989;Jean Lucas|78|1998;Luciano Juba|77|1999;Cauly|76|1995;Alan Patrick|77|1991;Rafael Borré|76|1995;Sergio Rochet|77|1993;Artur Jorge|74|1994;Carlos Vinícius|77|1995;Álvaro Montoro|77|2007;Danilo|80|2001;Savarino|77|1996;Alex Telles|76|1992;Eduardo Sasha|73|1992;Jhon Jhon|76|2002;Cleiton|76|1997;Gabriel Brazão|78|2000;Guilherme|75|1995;Gabriel Menino|74|2000;Willian Arão|72|1992;Zé Rafael|73|1993;Benjamín Rollheiser|75|2000;Álvaro Barreal|76|2000;Edinson Cavani|76|1987;Leandro Paredes|80|1994;Franco Armani|76|1986;Juan Fernando Quintero|77|1993;Marcos Acuña|77|1991;Gonzalo Montiel|78|1997;Ángel Di María|78|1988;Adrián Martínez|77|1992;Kendry Páez|76|2007;Sergio Ramos|77|1986;Keylor Navas|77|1986;Allan Saint-Maximin|79|1997;Sebastián Driussi|76|1996;João Palhinha|82|1995;Xavi Simons|84|2003;Mohammed Kudus|84|2000;Cristian Romero|86|1998;Micky van de Ven|85|2001;Murillo|84|2002;Morgan Gibbs-White|84|2000;Elliot Anderson|86|2002;Adam Wharton|84|2004;Jean-Philippe Mateta|83|1997;Antoine Semenyo|85|2000;Marc Guéhi|85|2000;Carlos Baleba|82|2004;Kaoru Mitoma|83|1997;Jarrod Bowen|83|1996;Jordan Pickford|85|1994;Jack Grealish|82|1995;Granit Xhaka|83|1992;Alejandro Garnacho|81|2004;Kobbie Mainoo|82|2005;Leny Yoro|82|2005;Lisandro Martínez|84|1998;Amad Diallo|83|2002;Warren Zaïre-Emery|85|2006;Senny Mayulu|81|2006;Gonçalo Ramos|83|2001;Lucas Chevalier|83|2001;Ethan Nwaneri|79|2007;Max Dowman|76|2009;Myles Lewis-Skelly|80|2006;Riccardo Calafiori|85|2002;Noni Madueke|83|2002;Gabriel Martinelli|84|2001;Gabriel Jesus|80|1997;Leandro Trossard|82|1994;Piero Hincapié|84|2002;Cody Gakpo|85|1999;Ibrahima Konaté|84|1999;Milos Kerkez|82|2003;Jeremie Frimpong|82|2000;Giorgi Mamardashvili|83|2000;Savinho|82|2004;Tijjani Reijnders|84|1998;Nico O'Reilly|84|2005;Omar Marmoush|83|1999;Bernardo Silva|84|1994;Pedro Neto|83|2000;Levi Colwill|83|2003;Liam Delap|80|2003""".replace('\n','').split(';')

UF = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split()
ESTADO = dict(p.rsplit(':', 1) for p in "Athletico Paranaense:PR,Atlético Mineiro:MG,Bahia:BA,Corinthians:SP,Coritiba:PR,Cruzeiro:MG,Flamengo:RJ,Fluminense:RJ,Fortaleza:CE,Grêmio:RS,Juventude:RS,Mirassol:SP,Novorizontino:SP,Palmeiras:SP,Red Bull Bragantino:SP,Santos:SP,São Paulo:SP,Vasco da Gama:RJ,Vila Nova:GO,Vitória:BA,Athletic:MG,Atlético Goianiense:GO,Botafogo:RJ,Botafogo-SP:SP,CRB:AL,Ceará:CE,Chapecoense:SC,Criciúma:SC,Cuiabá:MT,Ferroviária:SP,Goiás:GO,Inter de Limeira:SP,Internacional:RS,Maringá:PR,Náutico:PE,Operário:PR,Remo:PA,Santa Cruz:PE,Sport:PE,São Bernardo:SP,América-MG:MG,Avaí:SC,Londrina:PR,Ponte Preta:SP,Amazonas:AM,Anápolis:GO,Barra-SC:SC,Botafogo-PB:PB,Brusque:SC,Caxias:RS,Confiança:SE,Figueirense:SC,Floresta:CE,Guarani:SP,Itabaiana:SE,Ituano:SP,Maranhão:MA,Paysandu:PA,Volta Redonda:RJ,Ypiranga-RS:RS".split(','))
SERIE_C_2027 = set("ABC-RN,Amazonas,América-MG,Anápolis,ASA-AL,Avaí,Barra-SC,Botafogo-PB,Brusque,Caxias,Figueirense,Floresta,Gama-DF,Goiatuba-GO,Guarani,Ituano,Londrina,Maranhão,Nacional-AM,Paysandu,Ponte Preta,Uberlândia-MG,Volta Redonda,Ypiranga-RS".split(','))
LESTE = set("Atlanta United FC,CF Montréal,Charlotte FC,Chicago Fire FC,Columbus Crew,D.C. United,FC Cincinnati,Inter Miami CF,Nashville SC,New England Revolution,New York City FC,New York Red Bulls,Orlando City SC,Philadelphia Union,Toronto FC".split(','))
POS = {'Goleiro':'G','Defensor':'D','Meia':'M','Atacante':'A'}
# Liga do jogo: (país, divisão do arquivo) -> (código, nome, nível). As demais viram liga reduzida ou clube convidado.
LIGAS = {('Inglaterra','Premier League'):('ENG1','Premier League',1),('Inglaterra','EFL Championship'):('ENG2','EFL Championship',2),('Espanha','LaLiga'):('ESP1','LaLiga',1),('Espanha','Segunda División'):('ESP2','Segunda División',2),('Itália','Serie A'):('ITA1','Serie A italiana',1),('Itália','Serie B'):('ITA2','Serie B italiana',2),('Alemanha','Bundesliga'):('ALE1','Bundesliga',1),('Alemanha','2. Bundesliga'):('ALE2','2. Bundesliga',2),('França','Ligue 1'):('FRA1','Ligue 1',1),('França','Ligue 2'):('FRA2','Ligue 2',2),('Portugal','Primeira Liga'):('POR1','Primeira Liga',1),('Portugal','Liga Portugal 2'):('POR2','Liga Portugal 2',2),('Argentina','Argentine Primera División'):('ARG1','Primeira Divisão Argentina',1),('Arábia Saudita','Saudi Pro League'):('SAU1','Saudi Pro League',1),('EUA e Canadá','Major League Soccer'):('MLS1','Major League Soccer',1)}
REDUZIDAS = {'México':'MEX','Colômbia':'COL','Chile':'CHI','Uruguai':'URU','Equador':'EQU','Peru':'PER','Paraguai':'PAR','Bolívia':'BOL','Venezuela':'VEN','Países Baixos':'HOL','Japão':'JAP'}
CONF = {}
for c, ps in {'CONMEBOL':'Brasil,Argentina,Uruguai,Chile,Colômbia,Paraguai,Equador,Peru,Bolívia,Venezuela','CONCACAF':'EUA e Canadá,México,Costa Rica','AFC':'Arábia Saudita,Japão,Coreia do Sul,China,Catar,Emirados Árabes Unidos,Austrália','CAF':'Egito,Marrocos,África do Sul,Tunísia,Angola','OFC':'Nova Zelândia'}.items():
    for p in ps.split(','): CONF[p] = c

def registro(arq):
    # nome -> [(ano, país, posição, presença em bases)]; a presença diz o quanto o jogador é conhecido
    R = defaultdict(list); T = {'goalkeeper':'G','defender':'D','back':'D','midfielder':'M','winger':'A','forward':'A','striker':'A'}
    for l in csv.DictReader(open(arq, encoding='utf-8')):
        a = (l['date_of_birth'] or '')[:4]
        if not a.isdigit() or not 1980 <= int(a) <= 2011 or l['type'] != 'player': continue
        d = l['position'].lower(); pos = next((v for k, v in T.items() if k in d), '')
        n = sum(1 for k, v in l.items() if k and k.startswith('key_') and v)
        for nome in {l['name'], l['full_name']} - {'', None}: R[norma(nome)].append((int(a), l['nationality'], pos, n))
    return R
PAIS_EN = {'Brasil':'Brazil','Argentina':'Argentina','Inglaterra':'United Kingdom','Espanha':'Spain','Itália':'Italy','Alemanha':'Germany','França':'France','Portugal':'Portugal','Uruguai':'Uruguay','Chile':'Chile','Colômbia':'Colombia','Paraguai':'Paraguay','Equador':'Ecuador','Peru':'Peru','Bolívia':'Bolivia','Venezuela':'Venezuela','México':'Mexico','Arábia Saudita':'Saudi Arabia','Japão':'Japan','EUA e Canadá':'United States'}
def achar(R, nome, pos, pais):
    c = R.get(norma(nome), [])
    if pos in 'GDMA': c = [x for x in c if not x[2] or x[2] == pos or {x[2], pos} in ({'M','A'}, {'M','D'})]
    if not c: return None
    # quem joga hoje: prefere quem é da casa, tem a posição certa e aparece em mais bases
    nota = lambda x: x[3] + (4 if PAIS_EN.get(pais, '-') in (x[1] or '') else 0) + (3 if x[2] == pos else 0) - max(0, 1991 - x[0]) * 1.2
    c = sorted(set(c), key=nota, reverse=True)
    if len(c) > 1 and nota(c[0]) - nota(c[1]) < (2 if ' ' in nome else 6): return None
    return c[0]

# Clubes da Série D de 2027 que não jogaram em 2026: o elenco vem do clube atual no registro da CBF.
NOVOS_D = {'Anapolina S.A.F.-GO':'Anapolina-GO','CAP S.A.F.-PI':'Atlético-PI','Associacao Atletica Bataguassu-MS':'Bataguassu-MS','Boavista SAF-RJ':'Boavista-RJ','Capivariano-SP':'Capivariano-SP','North Ec Saf-MG':'North-MG','Novo Hamburgo-RS':'Novo Hamburgo-RS','São José EC SAF-SP':'São José-SP','Urt-MG':'URT-MG'}
# Jogaram a Série D de 2026 e não estão na de 2027: dão lugar aos de cima.
SAIRAM_D = set("Araguaína-TO,America-RJ,Atlético-BA,Atlético-CE,Blumenau-SC,CSE-AL,Central-PE,Democrata GV-MG,Galvez-AC,Independência-AC,Inhumas-GO,Lagarto-SE,Laguna-RN,Maricá-RJ,Monte Roraima-RR,Noroeste-SP,Operário-MT,Oratório-AP,Parnahyba-PI,Porto-BA,Primavera-MT,Real Noroeste-ES,Rio Branco-ES,Sampaio Corrêa-RJ,São Raimundo-RR,Tirol-CE,União-MT,Vitória-ES,Água Santa-SP".split(','))
def planilhaCD(arq, nomes27, ab, rel):
    import openpyxl
    wb = openpyxl.load_workbook(arq, data_only=True); cbf = {k: v for k, v in NOVOS_D.items()}
    for l in wb['Clubes'].iter_rows(values_only=True):
        if l[1] and l[3] and ' - ' in str(l[3]): a, uf = l[3].rsplit(' - ', 1); cbf[a + '-' + uf] = l[1]
    cru = lambda c: norma(re.sub(r'\s+', ' ', c or '')); cbf = {cru(k): v for k, v in cbf.items()}
    troca = {'União Rondonópolis-MT': 'União-MT'}; G = defaultdict(list); vistos = {}; pessoas = {}; resto = defaultdict(list)
    linhas = [l[1:] for w in ('Série C', 'Série D') for l in wb[w].iter_rows(values_only=True) if l[1] and l[3] in ('Série C', 'Série D')]
    linhas.sort(key=lambda l: (not l[8], l[3] is None, 'não reconciliado' in l[11], sorte(str(l[0]) + str(l[1]))))
    for nome, onde, div, pos, _, _, idade, completo, atual, idogol, idcbf, origem, *_ in linhas:
        nome = str(nome).strip(); so = 'não reconciliado' in origem; clube = onde
        if nome.isupper(): nome = nome.title()
        if atual:
            clube = cbf.get(cru(atual))
            if not clube: # já saiu para um clube que o jogo não tem; só volta se faltar gente
                resto[troca.get(onde, onde)].append((nome, pos, idade, idogol)); rel['C e D: já estão em clube fora da base'] += 1; continue
            if clube != onde: rel['C e D: colocados no clube atual da CBF'] += 1
        clube = troca.get(clube, clube)
        if clube in ab: rel['C e D: clube já tem elenco de 2027 no arquivo mundial'] += 1; continue
        if ' ' in nome and (norma(nome), pos) in nomes27: rel['C e D: já nas Séries A e B'] += 1; continue
        if idogol and idogol in pessoas: rel['C e D: mesma pessoa em dois clubes'] += 1; continue
        if idcbf and vistos.get(idcbf): rel['C e D: mesmo registro da CBF repetido'] += 1; continue
        # o registro da CBF sem par pode ser alguém que a lista já tem com outro apelido
        palavras = set(norma(completo or nome).split()) | {norma(nome).split()[0] if norma(nome) else ''}
        if so and any(norma(j['nome']).split() and norma(j['nome']).split()[0] in palavras for j in G[clube]): rel['C e D: provável repetição com outro apelido'] += 1; continue
        if any(norma(j['nome']) == norma(nome) and (j['pos'] == POS.get(pos, '?') or so) for j in G[clube]): rel['C e D: repetidos no mesmo clube'] += 1; continue
        if idcbf: vistos[idcbf] = True
        if idogol: pessoas[idogol] = True
        j = dict(nome=nome, pos=POS.get(pos, '?'), sit='', ref='2026', gol=idogol, conf=(2 if atual else 0) + (0 if so else 1) + (1 if pos else 0))
        if idade: j['ano'] = 2026 - int(idade); j['fonteIdade'] = True
        G[clube].append(j)
    for c, l in resto.items():
        for nome, pos, idade, idogol in l:
            if len(G[c]) >= 23 or c in ab: break
            if idogol in pessoas or not idade and any(norma(nome).split()[0] in norma(j['nome']).split() for j in G[c]) or any(norma(j['nome']) == norma(nome) for j in G[c]): continue
            j = dict(nome=nome.title() if nome.isupper() else nome, pos=POS.get(pos, '?'), sit='', ref='2026', gol=idogol, conf=0); G[c].append(j); rel['C e D: jogaram em 2026 e completam elenco curto'] += 1
            if idade: j['ano'] = 2026 - int(idade)
    for c, js in G.items(): # elenco de 2026 inclui quem passou no ano; fica com os mais confirmados
        lim = {'G': 5, 'D': 14, 'M': 14, 'A': 11, '?': 4 if len(js) > 24 else 30}; n = Counter(); fica = []
        for j in sorted(js, key=lambda j: (-j['conf'], sorte(j['nome'] + c))):
            if n[j['pos']] < lim[j['pos']]: n[j['pos']] += 1; fica.append(j)
        rel['C e D: fora por excesso no elenco'] += len(js) - len(fica); G[c] = fica
    return G

def principal(arq, arqReg, arqCD):
    R = registro(arqReg)
    linhas = list(csv.DictReader(open(arq, encoding='utf-8-sig'), delimiter=';'))
    clubes, elenco = {}, defaultdict(list)
    rel = Counter(); avisos = []
    nomes27 = {(norma(l['Jogador']), l['Posição']) for l in linhas if l['Grupo de dados'].startswith('Arquivo') and ' ' in l['Jogador'].strip()}
    ab = {l['Onde joga'] for l in linhas if l['Grupo de dados'].startswith('Arquivo') and l['Divisão'].startswith('Série')}
    apelido = {'Vasco':'Vasco da Gama','Athletic Club':'Athletic','Operário-PR':'Operário'}
    galaxy27 = any('2027' in l['Divisão'] and l['Onde joga'] == 'LA Galaxy' for l in linhas)
    vistos = set(); CD = planilhaCD(arqCD, nomes27, ab, rel); daPlanilha = {c for c, js in CD.items() if len(js) > 8}
    for c in sorted(SAIRAM_D, key=lambda c: -len(CD.get(c, [])))[24:]: CD.pop(c, None); avisos.append('ficou fora da Série D: ' + c) # 96 clubes, como na vida real
    for l in linhas:
        g, pais, div, clube, nome = l['Grupo de dados'], l['País da liga'], l['Divisão'], l['Onde joga'].strip(), l['Jogador'].strip()
        if not nome or not clube: continue
        if div == 'Emprestado fora da lista': rel['emprestados sem clube na base'] += 1; continue
        if g.startswith('Brasil'): # os elencos das Séries C e D vêm da planilha própria
            if apelido.get(clube, clube) in ab or clube in SAIRAM_D and clube not in CD: continue
            if (norma(nome), l['Posição']) in nomes27: rel['jogadores que já mudaram para as Séries A e B'] += 1; continue
            liga = ('BRA3', 'Série C', 3) if clube in SERIE_C_2027 else ('BRA4', 'Série D', 4)
        elif g.startswith('Arquivo'): liga = ('BRA1', 'Série A', 1) if div == 'Série A' else ('BRA2', 'Série B', 2)
        elif pais == 'EUA e Canadá': liga = LIGAS[(pais, 'Major League Soccer')]
        elif (pais, div) in LIGAS: liga = LIGAS[(pais, div)]
        elif pais in REDUZIDAS: liga = (REDUZIDAS[pais] + '1', 'Liga ' + {'México':'mexicana','Colômbia':'colombiana','Chile':'chilena','Uruguai':'uruguaia','Equador':'equatoriana','Peru':'peruana','Paraguai':'paraguaia','Bolívia':'boliviana','Venezuela':'venezuelana','Países Baixos':'holandesa','Japão':'japonesa'}[pais], 1)
        else: liga = (None, None, 1)
        ch = (pais, clube)
        if ch not in clubes:
            uf = ESTADO.get(clube) or (clube[-2:] if pais == 'Brasil' and clube[-2:] in UF and clube[-3] == '-' else None)
            limpo = re.sub(r' \((Uruguai|Paraguai)\)$', '', clube)
            if pais == 'Brasil' and re.search(r'-[A-Z]{2}$', clube) and re.sub(r'-[A-Z]{2}$', '', clube) not in ab: limpo = clube
            fo = FORCA.get(clube)
            if fo is None: fo = PADRAO.get({1:'Série A',2:'Série B',3:'Série C',4:'Série D'}[liga[2]] if pais == 'Brasil' else div if div in PADRAO else pais, 66) + sorte(clube, 7) - 3
            clubes[ch] = dict(nome=limpo, pais=pais, conf=CONF.get(pais, 'UEFA'), liga=liga[0], ligaNome=liga[1], nivel=liga[2], uf=uf, forca=fo, **({'lado': 'Leste' if clube in LESTE else 'Oeste'} if liga[0] == 'MLS1' else {}))
        if g.startswith('Brasil') and clube in daPlanilha: continue
        chave = (ch, norma(nome), l['Posição'])
        if chave in vistos: rel['repetidos no mesmo clube'] += 1; continue
        vistos.add(chave)
        elenco[ch].append(dict(nome=nome, pos=POS.get(l['Posição'], '?'), sit=l['Situação'], ref=l['Temporada ou referência']))
    for clube, js in CD.items():
        ch = ('Brasil', clube)
        if clube not in daPlanilha: continue
        if ch not in clubes:
            clubes[ch] = dict(nome=clube, pais='Brasil', conf='CONMEBOL', liga='BRA4', ligaNome='Série D', nivel=4, uf=ESTADO.get(clube) or clube[-2:], forca=FORCA.get(clube, 54 + sorte(clube, 7) - 3))
            if clube not in NOVOS_D.values(): avisos.append('clube novo: ' + clube)
        elenco[ch] = js
    # O mesmo nome completo, na mesma posição, em dois clubes do mesmo país: fica em um só.
    onde = defaultdict(list)
    for ch, js in elenco.items():
        for j in js:
            if ' ' in j['nome'] and not j.get('gol'): onde[(ch[0], norma(j['nome']), j['pos'])].append((ch, j))
    for k, v in onde.items():
        if len(v) > 1:
            v.sort(key=lambda t: (t[1]['ref'] != '2027', sorte(t[0][1] + k[1])))
            for ch, j in v[1:]: elenco[ch].remove(j); rel['mesmo nome em dois clubes'] += 1
    # Posições que faltavam, conferidas nos elencos da Wikipédia; o que sobrar é estimado.
    P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'posicoes.json'), encoding='utf-8'))
    for ch, js in elenco.items():
        for j in js:
            if j['pos'] == '?' and norma(j['nome']) in P: j['pos'] = P[norma(j['nome'])]; rel['posições completadas pela Wikipédia'] += 1
    for ch, js in elenco.items():
        for j in js:
            x = achar(R, j['nome'], j['pos'], ch[0])
            if 'ano' in j:
                rel['idades reais'] += 1
                if x and abs(x[0] - j['ano']) <= 1: j['ano'], j['nac'], j['fama'] = x[0], x[1], x[3]
                continue
            if not x: rel['idades estimadas'] += 1; continue
            j['ano'], j['nac'], j['fama'] = x[0], x[1], x[3]; rel['idades reais'] += 1
            if j['pos'] == '?' and x[2]: j['pos'] = x[2]; rel['posições completadas pelo registro aberto'] += 1
    for ch, js in elenco.items():
        semgol = not any(j['pos'] == 'G' for j in js)
        for j in sorted([j for j in js if j['pos'] == '?'], key=lambda j: sorte(j['nome'] + 'pos')):
            j['est'] = True; rel['posições estimadas'] += 1
            falta = {'D': 8, 'M': 8, 'A': 6}
            for k in js:
                if k['pos'] in falta: falta[k['pos']] -= 1
            j['pos'] = 'G' if semgol else max(falta, key=lambda p: falta[p] + sorte(j['nome'] + p, 10) / 20); semgol = False
    # Craques vão para o clube mais forte em que o nome aparece.
    nota = {}
    for c in CRAQUES:
        n, o, a = c.split('|')
        ach = [(clubes[ch]['forca'], ch, i) for ch, js in elenco.items() for i, j in enumerate(js) if norma(j['nome']) == norma(n)]
        if ach:
            fo, ch, i = max(ach, key=lambda t: t[0])
            if int(o) - fo > 16: avisos.append(f"{n} em {ch[1]}"); continue
            nota[(ch, i)] = (int(o), int(a))
        else: avisos.append(n)
    if ('Brasil', 'ABECAT-GO') in clubes: clubes[('Brasil', 'ABECAT-GO')]['nome'] = 'Agro-GO' # nome novo do clube na CBF
    saida_c, saida_j = [], []
    for ch in sorted(clubes, key=lambda c: (clubes[c]['pais'], clubes[c]['nivel'], c[1])):
        c, js = clubes[ch], elenco[ch]
        ci = len(saida_c); saida_c.append(c)
        def valorInterno(i):
            j = js[i]; idade = 2026 - j['ano'] if 'ano' in j else 24
            return (j.get('fama', 3) * (0.55 if idade > 35 else 0.8 if idade > 33 else 1.35 if idade < 21 else 1.15 if idade < 24 else 1) + sorte(ch[1] + j['nome'], 40) / 10
                    - (9 if j['sit'] in ('Base', 'Fora dos planos') else 0) + ((nota[(ch, i)][0] - c['forca'] + 8) * 10 if (ch, i) in nota else 0))
        ordem = sorted(range(len(js)), key=lambda i: -valorInterno(i))
        posto = Counter()
        for i in ordem:
            j = js[i]; p = j['pos']; certa = 'ano' in j
            t = {'G': 1, 'D': 5, 'M': 5, 'A': 3}[p]; k = posto[p]; posto[p] += 1
            queda = (k / t) * 3 if k < t * 2 else 6 + (k - 2 * t) * 0.9
            idade = 2026 - j['ano'] if certa else (17 + sorte(j['nome'] + 'i', 4) if j['sit'] == 'Base' else 20 + sorte(j['nome'] + 'i', 12))
            ovr = c['forca'] + (0 if c['forca'] > 78 else 1.5) - queda + (sorte(j['nome'] + ch[1], 40) - 20) / 14
            if idade <= 19: ovr -= (20 - idade) * 2
            if (ch, i) in nota: ovr, ano = nota[(ch, i)]; idade = 2026 - ano; certa = True
            # marcas: 1 posição estimada, 2 idade estimada
            saida_j.append([j['nome'], ci, p, max(35, min(94, round(ovr))), idade, (1 if j.get('est') else 0) | (0 if certa else 2), j.get('nac', '')])
    base = dict(data='2026-12-28', clubes=saida_c, jogadores=saida_j, relatorio=dict(rel), seriesD=dict(
faltam="Bangu,Baré,Camboriú,Cametá,Campinense,Castanhal,Desportiva,Foz do Iguaçu,Gramadense,Horizonte,Jataiense,Jequié,Murici,Porto Vitória,Potiguar,Primavera-SP,Rio Branco-AC,Rio Branco-VN,Rondoniense,Santa Cruz-AC,Santos-AP,São José-AP,Sobradinho,União-TO".split(',')))
    json.dump(base, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'base2.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(len(saida_c), 'clubes', len(saida_j), 'jogadores', dict(rel)); print('craques achados', len(nota), 'fora:', avisos)
    print(Counter(c['liga'] for c in saida_c)); print('sem goleiro:', [c['nome'] for i, c in enumerate(saida_c) if not any(j[1] == i and j[2] == 'G' for j in saida_j)])
    n = Counter(j[1] for j in saida_j); print('menos de 18:', [(saida_c[i]['nome'], n[i]) for i in range(len(saida_c)) if n[i] < 18]); print(Counter(c['uf'] for c in saida_c if c['pais'] == 'Brasil'))
if __name__ == '__main__': principal(*sys.argv[1:4])
