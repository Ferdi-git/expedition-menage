// Prépare le faux serveur (serveur.mjs, dans les fichiers du projet, à copier à côté) pour les tests des widgets.
import { comme, admin } from "./serveur.mjs";
const a="10000000-0000-4000-8000-000000000001",s="20000000-0000-4000-8000-000000000002";
await comme(a,"select menage_creer_couple('Ana')");const [{code}]=await comme(a,"select code from menage_couples");await comme(s,"select menage_rejoindre($1,'Sam')",[code]);
for(const [i,q] of [a,s,s].entries()) await comme(q,"insert into menage_taches (id,tache,qui,jour) values (gen_random_uuid(),'🧹 Passer le balai',$1,current_date)",[q]);
for(const k of ["lion-a","renard-b","corgi-t","panda-a"]) await admin("insert into menage_cartes (couple_id, carte, qui, n) select couple_id, $2, user_id, 1 from menage_membres where user_id=$1",[a,k]);
console.log("prêt");
