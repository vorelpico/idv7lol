# Nahrání do auta: BMW 330e G21 pre-LCI (iDrive 7)

Postup pro první instalaci na nedotčené auto. Každý krok uvádí předpoklad, akci, výsledek,
ověření a co dělat při chybě. Zdroje, ze kterých kroky vycházejí, jsou dole.

> **Riziko.** Krok C (flash) smaže kódování hlavní jednotky (HU_MGU) a párování BMW Digital
> Key. V nejhorším případě může jednotku poškodit. Bez úspěšného kroku D (obnova kódování)
> zůstane iDrive „nenakonfigurovaný“ a MGU Store odmítne instalaci. Zálohu a obnovu
> **neověřujeme na tvém autě předem**. Autor nástroje doporučuje E-Sys nebo ISTA; obnova přes
> BimmerCode se na autě idv7lol povedla, jinde ale byla jen částečná (README nástroje).

## Co je připravené na PC

| Co                                                                               | Kde                                                                | Verze                                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------- |
| Nástroj pro odemčení (zdrojový kód, prověřený: komunikuje jen s autem přes ENET) | `D:\ClaudeProjekty\Auta\iDrive7\nastroje\idrive7-8-ssh-root`       | commit `b81ee6b`, Python 3.14 + cryptography 51.0.1 ve `.venv` |
| Instalátor MGU Store                                                             | `D:\ClaudeProjekty\Auta\iDrive7\nastroje\mgu-store\mgu-install.js` | commit `880ba61`, SHA-256 `136f09d9…f4f8d`                     |
| Naše aplikace                                                                    | GitHub `vorelpico/idv7lol`, větev `cz-330e`                        | v0.2.2 + PHEV, téma Hybrid Daily                               |
| OpenSSH klient                                                                   | `C:\WINDOWS\System32\OpenSSH\ssh.exe`                              | součást Windows                                                |

Pokud jdeš k autu s jiným notebookem, zkopíruj celou složku `nastroje` a nainstaluj tam
Python 3 a Node.js 18 nebo novější. Složka `nastroje\idrive7-8-ssh-root\data` bude obsahovat
VIN, SSH klíč a zálohu kódování: **nikam ji nenahrávej**.

## A) Připojení a kontrola jen pro čtení

1. **Předpoklad:** auto stojí, nabíječka 12 V je připojená k baterii (nebo k bodům pro
   pomocné startování), zapalování je zapnuté (Start/Stop bez brzdy) a kabel ENET je v OBD
   a v notebooku.
2. **Akce:** spusť PowerShell **jako správce** a zadej:
   ```powershell
   cd D:\ClaudeProjekty\Auta\iDrive7\nastroje\idrive7-8-ssh-root
   .\.venv\Scripts\python.exe ssh_enable.py status
   ```
3. **Výsledek:** výpis verzí softwaru (SVK), IP hlavní jednotky a stav portu 22.
4. **Ověření:** výpis mi pošli. Zkontroluju typ jednotky a verze ještě před flashem.
5. **Při chybě:** brána nenalezena → zkontroluj, že síťový adaptér ENET má adresu
   `169.254.x.x` a že PowerShell běží jako správce. Auto mezitím mohlo usnout, zapni znovu
   zapalování.

## B) Zálohy (bez nich nepokračuj)

1. **Záloha kódování přes ENET (jen čtení):**
   ```powershell
   .\.venv\Scripts\python.exe ssh_enable.py preflight
   ```
   Výsledek: `data\preflight\…\coding_MGU.txt`, `backup.json`, `RESTORE.txt`, `SHA256SUMS`.
   Ověření: soubory existují a nejsou prázdné. Zkopíruj je ještě na flash disk.
2. **BimmerCode (vLinker):** připoj se, otevři modul hlavní jednotky (HU_MGU) a nech ho
   načíst. V BimmerCode ověř, že pro tuto jednotku máš uloženou zálohu, kterou půjde obnovit.
3. **Fotky nastavení:** jazyk, jednotky, rozložení dlaždic, zvuk (ekvalizér), profily řidiče,
   paměť sedadel, spárované telefony. Poznamenej si Digital Key, pokud ho používáš.
4. **Stop:** pošli mi výsledek kroků A a B. Až pak flash.

## C) Odemčení: jediný flash

**Předpoklad:** kroky A a B jsou hotové, nabíječka je připojená a máš 30–60 minut klidu.

```powershell
.\.venv\Scripts\python.exe ssh_enable.py flash --vin <VIN z technického průkazu> --persist --log flash.log
```

- **Výsledek:** jednotka se restartuje, nástroj počká a ohlásí `SSH OK as root`. Klíč a
  `connect.txt` uloží do `data\enrollments\<VIN>\`.
- **Během flashe** nevypínej zapalování, neodpojuj kabel, neotvírej dveře a nemanipuluj
  s autem.
- **Když se jednotka zasekne v programovacím režimu:**
  `.\.venv\Scripts\python.exe ssh_enable.py exit-prog` (nic nezapisuje, jen ukončí režim).
- **Když port 22 odpovídá, ale přihlášení odmítne:** nic dalšího neflashuj a pošli mi log.
- **Flash nikdy neopakuj** „pro jistotu“. Pokud SSH později přestane odpovídat, použij
  `enable` (bez flashe).

## D) Obnova kódování

1. **Akce:** BimmerCode → HU_MGU → obnovit zálohu (nebo kódování podle výbavy auta, pokud
   to BimmerCode nabídne).
2. **Ověření úplnosti (důležité):** jazyk čeština, dlaždice, obraz couvací kamery a PDC,
   CarPlay, zvuk, pop-up jízdního režimu, menu nastavení. README nástroje uvádí, že
   neúspěšná obnova se projeví právě tím, že _část_ těchto věcí zůstane resetovaná.
3. **Při neúplné obnově:** auto je pojízdné, ale něco chybí. Neflashuj znovu. Kódování
   podle FA přes ISTA nebo E-Sys, případně v servisu.

## E) Instalace MGU Store

Kabel ENET zůstává zapojený a PowerShell běží jako správce:

```powershell
cd D:\ClaudeProjekty\Auta\iDrive7\nastroje\mgu-store
node mgu-install.js first-install --identity D:\ClaudeProjekty\Auta\iDrive7\nastroje\idrive7-8-ssh-root\data\enrollments\<VIN>\id_rsa
```

- **Výsledek:** instalátor sám najde jednotku a nainstaluje Store. Na otázku
  `Restart the head unit now? [y/N]` odpověz `y`.
- **Ověření:** v menu aplikací je dlaždice MGU Store.
- **Chyba „coding is missing“:** krok D se nepovedl. Nejdřív je potřeba obnovit kódování.

## F) Naše aplikace, eDrive a mapa v budících (v autě)

Store potřebuje internet: hotspot z telefonu a nástroj `mgu-uplink`, který instalátor
přidává ve výchozím nastavení.

1. MGU Store → **Settings** → **Add source** → `vorelpico/idv7lol` → zvol větev **`cz-330e`**.
   Nepřidávej současně `ALMSTRA/idv7lol`, protože jde o stejnou aplikaci.
2. Store → **idv7lol** → **Install**. Nejdřív se nainstaluje `cluster-render`. Restartuj,
   pokud o to Store požádá.
3. Store → **eDrive** (zdroj `idrive7-apps` je ve Store předem) → Install. Je to zdroj stavu
   nabití a výkonu baterie. **V nastavení eDrive nech vypnuté „Battery Control at every
   start“ a „Sport at a low charge“.** Obě funkce mění režim auta a ve výchozím stavu jsou
   vypnuté.
4. Store → **Maps on cluster** (zdroj `idrive-apps`) → Install. V jeho aplikaci zapni mapu
   na štítu. Úprava CarPlay se projeví po restartu jednotky.

## G) První test na stojícím autě

1. Aplikace **idv7lol** → záložka Themes → **Hybrid Daily** → **Try 10 s**. Po 10 s se
   samo vrátí tovární zobrazení.
2. Pak **Show**. Ověř, že kontrolky a výstrahy BMW zůstávají viditelné, že sedí rychlost,
   otáčky, SOC a dojezd a že v okně je Apple Maps z CarPlay.
3. **Show** znovu → tovární budíky se vrátí do 1 s. Teprve potom jízda.
4. Na stránce **Signals** v aplikaci zkontroluj `hybrid.*`. Hodnota „—“ znamená, že data
   nechodí. Pošli mi fotku stránky, doladíme to.

## H) Vrácení a odinstalace (čtyři různé věci)

| Co chceš                              | Jak                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------- |
| Tovární budíky hned                   | idv7lol → **Show** (vypnout), nebo Settings → Show on the cluster: Off |
| Odebrat aplikaci                      | MGU Store → Installed → idv7lol → Remove                               |
| Odebrat Store a všechno z něj         | `node mgu-install.js uninstall --identity …\id_rsa`                    |
| Původní software jednotky (bez rootu) | jen ISTA nebo servis přeprogramováním; potom znovu kódovat             |

**Před aktualizací I-Step** (v servisu nebo přes internet) vypni Show. Autor Store
doporučuje před aktualizací odinstalovat Store i jeho aplikace (mgu-store #280).

## Zdroje

- `cauliflowermossgrape/idrive7-8-ssh-root` @ `b81ee6b`: README (záloha, flash, enable,
  exit-prog), `mgu7/preflight.py` (záloha jen čtením UDS 0x22), poznámky k vydání v1.4.0.
- `robertnisipeanu/mgu-store` @ `880ba61`: README (Install, Sources, Uninstall),
  `deploy/mgu-install.js` (kontaktuje jen api.github.com a auto).
- `robertnisipeanu/idrive-apps` @ `53923db`: `native/waze-on-cluster/patch/patchd.js`
  (CarPlay se upravuje v paměti, s vrácením).
- `ALMSTRA/idv7lol` `docs/user/DEPLOYMENT.md` (Store, Try 10 s, Show, odinstalace).
