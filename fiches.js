// Le dos des cartes : taille adulte habituelle en cm (longueur du corps, hauteur au garrot pour les grands, envergure pour les papillons),
// région du monde, et où on le trouve. Une race : le pays d'où elle vient. Poids, vitesse et vie sont dans faits.js.
export const ZONES = { af: "Afrique", eu: "Europe", as: "Asie", am: "Amérique", oc: "Océanie", me: "Mers et océans", mo: "Partout dans le monde", lg: "Légendes" };
export const FICHES = Object.fromEntries(`europeen|46|eu|Europe
roux|46|mo|Partout avec nous
noir|46|mo|Partout avec nous
siamois|45|as|Thaïlande
mainecoon|60|am|États-Unis
ragdoll|58|am|États-Unis
golden|57|eu|Écosse
labrador|56|am|Canada
husky|56|as|Sibérie
corgi|28|eu|Pays de Galles
shiba|38|as|Japon
berger|60|eu|Allemagne
okapi|150|af|Congo
tapir|100|as|Malaisie et Indonésie
fourmilier|120|am|Brésil
quokka|45|oc|Australie
macareux|28|eu|Islande et Norvège
becsabot|120|af|Ouganda et Soudan du Sud
casoar|150|oc|Australie et Nouvelle-Guinée
axolotl|24|am|Mexique
murene|120|me|Mers chaudes
mandrill|80|af|Gabon et Cameroun
irbis|110|as|Himalaya
pelican|160|af|Afrique et sud de l’Europe
tatou|45|am|Du Texas à l’Argentine
porcepic|70|af|Afrique et Italie
mouffette|35|am|États-Unis et Canada
picepeiche|24|eu|Europe
geaibleu|28|am|États-Unis et Canada
scorpion|15|af|Afrique
wombat|100|oc|Australie
echidne|40|oc|Australie
opossum|45|am|Amérique du Nord
blaireau|75|eu|Europe
wallaby|80|oc|Australie
phacochere|70|af|Savanes d’Afrique
hyene|80|af|Savanes d’Afrique
koudou|140|af|Afrique du Sud et de l’Est
impala|90|af|Afrique du Sud et de l’Est
oryx|120|af|Namibie
marmotte|50|eu|Alpes
chienprairie|35|am|États-Unis
mangouste|35|af|Afrique
chacal|42|af|Afrique
coati|55|am|Amérique du Sud
serval|58|af|Savanes d’Afrique
caracal|45|af|Afrique et Asie
babouin|75|af|Afrique
gibbon|55|as|Asie du Sud-Est
ouistiti|19|am|Brésil
tamarin|25|am|Brésil
tamarinemp|24|am|Pérou et Brésil
capucin|40|am|Amérique centrale
martinpecheur|17|eu|Europe
cigogne|105|eu|Europe
heron|94|eu|Europe
spatule|80|eu|Europe
ibis|68|af|Afrique
calao|50|af|Afrique
kookaburra|43|oc|Australie
urubu|65|am|Des États-Unis au Chili
condor|120|am|Andes
cacatoes|48|oc|Australie
loriquet|28|oc|Australie
faisan|80|as|Asie
emeu|175|oc|Australie
huppe|28|eu|Europe
jaseur|19|eu|Scandinavie
chardonneret|13|eu|Europe
mesange|12|eu|Europe
rougegorge|14|eu|Europe
balbuzard|58|mo|Presque partout
fou|93|me|Atlantique Nord
cormoran|90|mo|Presque partout
avocette|44|eu|Europe
grebe|49|eu|Europe
loriot|24|eu|Europe
iguane|150|am|Amérique centrale
komodo|260|as|Indonésie
scinque|18|mo|Pays chauds
salamandre|20|eu|Europe
triton|10|eu|Europe
dendrobate|4|am|Amérique du Sud
mante|7|eu|Sud de l’Europe
criquet|5|mo|Presque partout
cigale|4|eu|Provence
mygale|13|am|Amérique du Sud
atlas|24|as|Asie du Sud-Est
demoiselle|4|eu|Europe
rascasse|33|me|Océan Indien et Pacifique
nudibranche|4|me|Toutes les mers
seiche|45|me|Méditerranée et Atlantique
mantaray|450|me|Mers chaudes
oursin|7|me|Toutes les mers
nautile|20|me|Océan Pacifique
beluga|430|me|Océan Arctique
lamantin|300|me|Floride et Caraïbes
otarie|210|me|Océan Pacifique
yak|160|as|Tibet
elan|195|eu|Scandinavie et Canada
renne|110|eu|Laponie
furet|38|eu|Europe
cochoninde|25|am|Pérou
daman|45|af|Afrique
etoile|20|me|Toutes les mers
escargot|4|eu|Europe
libellule|7|eu|Europe
jaguar|150|am|Amazonie
leopard|140|af|Afrique et Asie
tortuegeante|120|am|Îles Galápagos
alpaga|90|am|Pérou
orque|650|me|Tous les océans
chauvesouris|5|mo|Presque partout
pie|46|eu|Europe
corneille|47|eu|Europe
canard|56|eu|Europe
abeille|1.3|mo|Presque partout
pieride|5|eu|Europe
idea|11|as|Asie du Sud-Est
papitigre|10|am|États-Unis
dindon|115|am|États-Unis
faucon|45|mo|Presque partout
moineau|15|mo|Partout avec nous
python|150|oc|Nouvelle-Guinée
crotale|120|am|États-Unis
gruecour|105|af|Afrique de l’Est
gruedem|95|as|Asie centrale
cardinal|22|am|États-Unis
gnou|135|af|Savanes d’Afrique
elandcap|160|af|Afrique
coyote|58|am|États-Unis
lynxroux|55|am|États-Unis
ocelot|80|am|Amérique du Sud
puma|140|am|Du Canada au Chili
tangara|18|am|Amérique du Sud
colin|25|am|Californie
guepe|1.5|eu|Europe
bourdon|2.5|eu|Europe
canari|13|eu|Îles Canaries
genette|50|af|Afrique et Espagne
courlis|55|eu|Europe
mandarin|45|as|Chine et Japon
butor|75|eu|Europe
aigrette|60|eu|Europe
guepier|28|eu|Sud de l’Europe
baliste|50|me|Mers chaudes
lion|110|af|Savanes d’Afrique
tigre|100|as|Inde
panda|150|as|Chine
elephant|320|af|Afrique
girafe|500|af|Savanes d’Afrique
dauphin|280|me|Tous les océans
cheval|160|mo|Partout avec nous
loup|75|eu|Europe, Asie et Canada
ourspolaire|230|me|Banquise arctique
manchot|100|me|Antarctique
koala|75|oc|Australie
lapin|40|eu|Europe
renard|70|eu|Europe, Asie et Canada
requin|450|me|Tous les océans
aigle|85|am|États-Unis et Canada
zebre|130|af|Savanes d’Afrique
gorille|170|af|Afrique centrale
guepard|80|af|Savanes d’Afrique
hippopotame|150|af|Fleuves d’Afrique
rhinoceros|175|af|Afrique du Sud
kangourou|160|oc|Australie
crocodile|420|af|Afrique
oursbrun|200|eu|Europe, Asie et Canada
hibou|65|eu|Europe et Asie
tortuemer|105|me|Mers chaudes
baleine|1400|me|Tous les océans
herisson|24|eu|Europe
ecureuil|21|eu|Europe
cerf|125|eu|Europe
flamant|130|af|Afrique et Camargue
ara|85|am|Amazonie
paon|110|as|Inde
pandaroux|58|as|Himalaya
loutre|75|eu|Europe
phoque|165|me|Mers froides du Nord
vache|140|mo|Partout avec nous
cochon|80|mo|Partout avec nous
chimpanze|85|af|Afrique centrale
mouton|75|mo|Partout avec nous
chevre|75|mo|Partout avec nous
poule|40|mo|Partout avec nous
ane|120|mo|Partout avec nous
dromadaire|185|af|Sahara et Arabie
lama|115|am|Pérou et Bolivie
raton|55|am|États-Unis et Canada
suricate|28|af|Désert du Kalahari
paresseux|58|am|Costa Rica et Brésil
cameleon|40|af|Afrique et Madagascar
rainette|6|am|Costa Rica
monarque|10|am|Du Canada au Mexique
coccinelle|0.7|eu|Europe
meduse|30|me|Toutes les mers
pieuvre|90|me|Toutes les mers
hippocampe|13|me|Mers calmes
clown|9|me|Grande Barrière de corail
toucan|60|am|Brésil
cygne|150|eu|Europe
autruche|240|af|Savanes d’Afrique
colibri|9|am|Amérique
lynx|65|eu|Europe et Sibérie
orang|130|as|Bornéo et Sumatra
maki|43|af|Madagascar
bison|175|am|États-Unis et Canada
capybara|115|am|Amérique du Sud
licorne||lg|Légendes d’Europe
dragon||lg|Légendes du monde entier
griffon||lg|Légendes de Perse et de Grèce
phenix||lg|Légendes d’Égypte et de Grèce
pegase||lg|Mythes grecs
fourmi|0.8|mo|Partout sauf en Antarctique
moustique|0.6|mo|Partout où il y a de l’eau
mouche|1|mo|Partout avec nous
syrphe|1.3|eu|Jardins d’Europe
morpho|13|am|Du Mexique à l’Amazonie
paonjour|6|eu|Europe et Asie
machaon|8|eu|Europe, Asie et Amérique du Nord
sphinx|6|eu|Europe et Asie
actias|10|am|États-Unis et Canada
rhino|3.5|eu|Europe
lucane|7|eu|Forêts de chênes d’Europe
cetoine|1.8|eu|Europe
hanneton|2.8|eu|Europe
charancon|1.5|mo|Presque partout
phasme|8|mo|Pays chauds
sauterelle|4|mo|Prairies et jardins
sautfeuille|5|am|États-Unis
grillon|2.5|eu|Sud de l’Europe, Afrique et Asie
frelon|3|eu|Europe et Asie
sauteuse|1.2|mo|Presque partout
argiope|1.6|eu|Europe
veuve|1.2|am|États-Unis et Mexique
crabespider|0.9|eu|Europe et Amérique du Nord
scolopendre|13|mo|Pays chauds, sud de la France aussi
scutigere|2.8|mo|Nos maisons
millepattes|10|mo|Sols humides
cloporte|1.5|mo|Sous les pierres et les pots
punaise|1.3|mo|Jardins et potagers
limace|11|eu|Jardins d’Europe
chenille|4|mo|Partout où il y a des feuilles
luciole|1.3|am|États-Unis
ephemere|2|mo|Près des rivières
cafard|4|mo|Partout au chaud
hamster|15|as|Syrie et Turquie
mulot|9.5|eu|Europe
rat|24|mo|Partout avec nous
castor|85|am|États-Unis et Canada
taupe|14|eu|Europe
morse|300|me|Océan Arctique
fennec|38|af|Sahara
sanglier|80|eu|Europe et Asie
belette|20|eu|Europe, Asie et Amérique du Nord
loutremer|130|me|Pacifique Nord
glouton|80|eu|Scandinavie, Sibérie et Canada
mouflon|95|am|Montagnes Rocheuses
bouquetin|85|eu|Alpes
buffle|150|af|Savanes d’Afrique
poney|130|eu|Islande et îles Britanniques
chinchilla|28|am|Chili
loris|22|as|Inde et Sri Lanka
ornitho|45|oc|Est de l’Australie
pigeon|33|mo|Toutes les villes
mouette|36|eu|Europe et Asie
hirondelle|17|mo|Presque partout, elle voyage
oie|85|mo|Fermes du monde entier
corbeau|63|eu|Europe, Asie et Amérique du Nord
effraie|36|mo|Presque partout
harfang|60|am|Tout autour de l’Arctique
perruche|18|oc|Australie
inseparable|16|af|Namibie
vautour|100|eu|Europe, Afrique et Asie
albatros|85|me|Océans du Sud et Pacifique
coq|65|mo|Fermes du monde entier
pintade|55|af|Afrique
kiwi|45|oc|Nouvelle-Zélande
poissonrouge|20|as|Chine
koi|65|as|Japon
crabe|8|me|Toutes les mers
bernard|5|me|Plages et fonds marins
crevette|6|me|Toutes les mers
globe|50|me|Mers chaudes et fleuve Congo
anemone|15|me|Toutes les mers
mandarinp|6|me|Pacifique, du Japon à l’Australie
piranha|30|am|Amazonie
grenouille|8|mo|Près des mares
crapaud|10|mo|Jardins et forêts
cobra|150|as|Asie et Afrique
boa|220|am|Amérique centrale et du Sud
gecko|25|af|Madagascar
lezard|18|eu|Murs du sud de l’Europe
pogona|50|oc|Déserts d’Australie
basilic|70|am|Costa Rica et Nicaragua
vipere|60|eu|Europe et Asie
tortueb|25|am|États-Unis
alligator|300|am|Floride et Louisiane`.split("\n").map((l) => { const [k, taille, zone, pays] = l.split("|"); return [k, { taille: +taille || null, zone, pays }]; }));
const virgule = (n) => String(n).replace(".", ",");
export const enTaille = (cm) => (cm >= 100 ? `${virgule(Math.round(cm / 10) / 10)} m` : cm < 1 ? `${Math.round(cm * 10)} mm` : `${virgule(cm)} cm`);
export const enPoids = (kg) => (kg >= 1000 ? `${virgule(Math.round(kg / 100) / 10)} tonne${kg >= 2000 ? "s" : ""}` : kg >= 1 ? `${virgule(kg)} kg` : kg >= 0.001 ? `${virgule(Math.round(kg * 1000))} g` : `${virgule(+(kg * 1000).toFixed(2))} g`);
export const enVitesse = (v) => (v < 1 ? `${Math.max(1, Math.round((v * 1000) / 60))} m par minute` : `${virgule(v)} km/h`);
export const enVie = (ans) => (ans < 0.95 ? `${Math.max(1, Math.round(ans * 12))} mois` : `${virgule(ans)} an${ans >= 2 ? "s" : ""}`);
