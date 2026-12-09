# Ověření proveditelnosti: BMW 330e G21, iDrive 7

Stav k 9. 12. 2026. Pracovní větev `cz-330e`, založená na upstreamu idv7lol `v0.2.2`.

Slova o stavu se v tomto dokumentu používají přesně v tomto významu:

- **implementováno**: kód existuje;
- **otestováno na PC**: prošly testy nebo simulace na počítači;
- **doloženo autorem**: tvrzení autora upstreamu, které jsme neověřili;
- **ověřeno na 330e**: vyzkoušeno na mém autě. Zatím nic.

## Cílové auto

BMW 330e Touring G21 **před faceliftem (pre-LCI)**, první registrace 25. 4. 2022. Má dva
samostatné displeje, 12,3" přístrojový štít (Live Cockpit Professional) a 10,25" centrální
displej, a systém iDrive 7 (MGU). Tohle je údaj od uživatele; registrace odpovídá pre-LCI,
protože LCI se vyrábí od 07/2022. **Ověřit** podle výbavy (FA) a data výroby. LCI se zakřiveným
dvojdisplejem má iDrive 8, který idv7lol nepodporuje (`docs/compatibility/COMPATIBILITY.md`).

Plochy v editoru:

- **štít**: cíl `panel` rendereru `cluster-render`, 1920×720 (doloženo autorem na F98);
- **centrál**: plocha naší aplikace, plátno kitu 1600×520 pod lištou záložek (`page.js`). Zbytek
  10,25" displeje patří systému BMW.

## Rozhodnutí o základu

Základem je fork **ALMSTRA/idv7lol**. Funkční editor budíků, kompilátor, validátor, simulátor
i aplikaci v autě nepřepisujeme. Doplníme tyto věci:

1. **PHEV data na budících.** Aplikace v autě dnes neplní žádný signál `hybrid.*`, i když je
   katalog zná. Ověřeno čtením kódu `apps/idv7lol/*.js`: soubor `signals.js` plní jen
   spalovací a společné signály a režimy PHEV převádí na `COMFORT`.
2. **Sdílené čtení baterie.** SOC a výkon nebudeme číst vlastními UDS dotazy. Odebereme je
   ze sdíleného souboru aplikace **eDrive** (cauliflowermossgrape/idrive7-apps, MIT), viz níže.
   Pasivní SOME/IP signály (teplota baterie, relativní výkon eDRIVE, napětí HV) se
   odebírají přímo.
3. **Centrální displej.** Stránka aplikace idv7lol (plátno kitu 1600×520: obdélníky, oblouky,
   čáry, text, žádné bitmapy) dostane editovatelný dashboard se stránkami Přehled, Hybrid
   a baterie, Motor, Převodovka a Nastavení. Oba displeje tak sdílí jeden odběr signálů.
4. **Čeština.** Lokalizace Studia (dnes EN/ES/RU/JA/ZH) a české znaky v atlasech písma pro auto.
   Atlasy dnes nemají ani jedno z `áčďéěíňóřšťúůýž`, stránka centrálu diakritiku odstraňuje
   (`page.js`, funkce `ascii`) a atlas budíků obsahuje převážně velká písmena.
5. **Profil 330e** v simulátoru a v logice paliva. Simulátor měl výchozí nádrž 59 l a nesimuloval
   hybrid (SOC konstantní, motor běžel pořád). **Hotovo (otestováno na PC):** model PHEV
   (`PARAMS_330E`: jízda na elektřinu s motorem na 0 ot/min, start motoru při kickdownu, rychlosti
   a nízkém SOC, režimy Hybrid, Electric, Sport a Battery Control, rekuperace se záporným výkonem,
   nabíjení v P) a scénáře `phev-electric`, `phev-hybrid-transition`, `phev-standstill-charging`
   a `phev-data-loss`. Čísla jsou ilustrativní, nejsou to měření 330e. Logika paliva v `fuel.js`
   zatím zůstává (viz chybějící údaje).
6. **Tři návrhy**: Hybrid Daily, Electric Minimal a Sport.

**Úprava továrního menu iDrive je mimo rozsah.** Žádný z prověřených projektů ji neumí ani
nedokumentuje. Ovládáme jen plochu naší aplikace na centrálu a vrstvy přidělené
`cluster-render` na budících.

## Tabulka proveditelnosti

| Funkce                                                         | Zdroj a commit                                                                                                                                                                       | Stav implementace                                   | Test v autě                                                          | Podpora 330e                                 | Omezení                                                                                                                                    | Další krok                                                               |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Vlastní layout celé plochy budíků                              | idv7lol `6ea6e49` (v0.2.2), cluster-render 0.9.4 (idrive-apps `53923db`)                                                                                                             | implementováno, otestováno na PC                    | doloženo autorem: X4 M (F98) 2021, SW `20w44.1-1-3`                  | neověřeno                                    | panel 1920×720, max. 64 vrstev, 16 MiB paměti rendereru; tovární kontrolky a pop-upy zůstávají nahoře (doloženo autorem)                   | zjistit verzi HU a `cluster-render` v mém autě                           |
| Jen střední oblast budíků                                      | idv7lol (profily ploch v `theme-schema/display-profiles.ts`)                                                                                                                         | implementováno: témata mohou kreslit jen část       | neověřeno                                                            | neověřeno                                    | tovární budíky v nezakryté části zůstávají                                                                                                 | vyzkoušet v simulátoru se zónami                                         |
| Vlastní centrální aplikace                                     | idv7lol `page.js` + kit canvas; jako vzor idrive7-apps `3910df7`                                                                                                                     | **chybí**: dnes jen výběr témat a diagnostika       | doloženo autorem: stránka idv7lol běží na X4 M                       | neověřeno                                    | plátno 1600×520, bez bitmap, fonty bez češtiny                                                                                             | navrhnout model stránek a widgetů pro centrál                            |
| Zásah do továrního menu iDrive                                 | žádný zdroj                                                                                                                                                                          | nerealizovatelné s prověřenými projekty             | —                                                                    | —                                            | mimo rozsah                                                                                                                                | v editoru zobrazit hranici plochy aplikace                               |
| Apple Maps a souběh s layoutem                                 | idrive-apps `waze-on-cluster` + cluster-render (sdílí sloty)                                                                                                                         | implementováno upstreamem; idv7lol má okno pro mapu | doloženo autory (jiná auta); issue #38 ukazuje závislost na firmwaru | neověřeno                                    | instalační hook `waze-on-cluster` zapisuje CarPlay patch, **hook ještě projít**                                                            | prohlédnout hook a pořadí vrstev, test až na stojícím autě               |
| Spalovací data (rychlost, otáčky, převodovka, teploty, palivo) | idv7lol `signals.js` (SOME/IP)                                                                                                                                                       | implementováno                                      | doloženo autorem (X4 M)                                              | neověřeno; 330e má jiný motor a hybridní 8HP | nádrž 330e je nutné ověřit; `engine.running` u PHEV ověřit                                                                                 | profil 330e, test v simulátoru                                           |
| PHEV data: SOC, výkon, elektrický dojezd, režim                | eDrive app idrive7-apps `3910df7`: SOC přes UDS DID `DDBC` z řídicí jednotky baterie, sdílený soubor `/tmp/mgu-edrive.json`; pasivně `Efficiencytainment2`, `LSCDataSink`, `KombiIF` | **chybí** v idv7lol                                 | doloženo autorem eDrive: X5 45e; pro 330e jen poznámka v README      | neověřeno                                    | UDS čtení jen přes eDrive (ten přestává číst u zaparkovaného auta); eDrive má i **zápisové** funkce, výchozí stav vypnuto, necháme vypnuté | doplnit odběr sdíleného souboru a pasivních signálů, mapovat režimy PHEV |
| Návrat k originálnímu zobrazení                                | idv7lol: vypnutí odstraní vrstvy; cluster-render uklízí při odpojení                                                                                                                 | implementováno                                      | doloženo autorem: návrat do 1 s                                      | neověřeno                                    | pád nebo timeout procesu je nutné **výslovně otestovat**                                                                                   | test v simulaci, pak na stojícím autě                                    |
| Odinstalace aplikace × obnova firmwaru                         | mgu-store `880ba61`: Remove, rollback, `uninstall`; unlock idrive7-8-ssh-root `b81ee6b`                                                                                              | Store implementováno                                | doloženo autory                                                      | neověřeno                                    | odebrání aplikace ≠ odebrání Store ≠ obnova kódování ≠ obnova původního SW (debug image zůstává)                                           | rozepsat v návodu jako čtyři samostatné operace                          |

## Licence použitých komponent

| Repozitář                               | Commit (9. 12. 2026)                                | Licence                                | Jak ho použijeme                                                          |
| --------------------------------------- | --------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------- |
| ALMSTRA/idv7lol                         | `6ea6e491fab2290e7e73b76d18f685b81f2c819a` (v0.2.2) | GPL-3.0-or-later                       | fork; naše změny jsou také GPL                                            |
| robertnisipeanu/mgu-store               | `880ba612be9278b5608bd0166f7dc80a08ceabc7`          | GPL-3.0                                | instalace v autě, nic nekopírujeme                                        |
| robertnisipeanu/idrive-apps             | `53923db9848ac16345c410f91a8cb46e08c05d36`          | GPL-3.0; klient cluster-render MPL-2.0 | závislost (cluster-render, mapa)                                          |
| cauliflowermossgrape/idrive7-apps       | `3910df70711834c2ee03a06f5d9c92f1f176cad1`          | MIT                                    | eDrive jako zdroj SOC (samostatná aplikace), vzor pro UI                  |
| eroobeeroo/idrive7-cluster-info         | `f3942272c9dcc790bda5eeec170bc10177e66e9d`          | PolyForm Noncommercial 1.0.0; kit MIT  | **nekopírovat** do GPL forku, jen studovat                                |
| eroobeeroo/idrive7-apps                 | `9aeae34bd3f855b65f783892e2a20c2ed557fbb7`          | PolyForm Noncommercial 1.0.0; kit MIT  | **nekopírovat**, a neinstalovat současně s eDrive od cauliflowermossgrape |
| cauliflowermossgrape/idrive7-8-ssh-root | `b81ee6b768a77aab754900560a71657ad9724fcd`          | Unlicense                              | jen pro první odemčení, **nikdy se nespouští automaticky**                |

## Jak se kód dostane do auta

Tyto cesty dokládá dokumentace upstreamu, na 330e ověřené nejsou:

1. **Jednou kabelem ENET:** odemčení root SSH a instalace MGU Store. Tento krok flashuje
   ladicí image a maže kódování HU. Bez zálohy a plánu obnovy se neprovádí.
2. **Aplikace:** v MGU Store přidat zdroj „GitHub repository“ s mým forkem (auto potřebuje
   internet: `mgu-uplink` a hotspot telefonu), nebo bez internetu přes USB flash disk
   s checkoutem repozitáře („Add from USB“).
3. **Témata:** export ze Studia na USB do `idv7lol/themes/*.idv7pkg`. Aplikace si je sama
   nainstaluje. Na autě to zatím ověřeno není ani u autora.

Kabel tedy slouží k prvnímu odemčení a k údržbě přes SSH. Běžná změna vzhledu žádné nové
flashování nepotřebuje.

## Chybějící údaje o autě

Žádný z nich neblokuje vývoj na PC. Blokují jen nasazení.

| Údaj                                            | Proč                                | Nedestruktivní způsob zjištění                                                     |
| ----------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------- |
| Označení HU (MGU) a jeho HW/SW verze            | kompatibilita aplikace a rendereru  | E-Sys: připojení přes ENET, čtení SVT (jen čtení, nic se neprogramuje)             |
| Označení a SW přístrojového štítu (KOMBI)       | rozměry plochy, chování rendereru   | E-Sys, čtení SVT                                                                   |
| I-Step (tovární a aktuální)                     | issue #38: chyby závisí na firmwaru | E-Sys (VCM / čtení FA a I-Step), nebo verze softwaru v menu auta                   |
| Výbava: Live Cockpit Professional (6U3), HUD ne | potvrzení předpokladu               | E-Sys: čtení FA, seznam SA kódů                                                    |
| Stav rootu a MGU Store                          | jestli je potřeba odemknutí         | v autě hledat dlaždici MGU Store; dřívější úpravy znáš ty                          |
| Objem nádrže 330e G21                           | procento paliva                     | technický průkaz nebo uživatelská příručka (předpoklad zhruba 40 l, **neověřeno**) |
| Kapacita HV baterie                             | kWh na % SOC                        | příručka (eDrive README uvádí 12 kWh pro 330e, **neověřeno**)                      |
| Odpovídá jednotka baterie na DID `DDBC`         | SOC pro budíky                      | po instalaci Store a eDrive: jeho stránka Diagnostics (čtení, žádný zápis)         |

vLinker BM+ nenahrazuje ENET pro odemykací postup. Pro čtení kódování přes BimmerCode
použitelný je, jenže úplná záloha podle README unlock nástroje má jít přes E-Sys.
