# Astrolabio3D — di Enio Vanzin

**Demo online (GitHub Pages):** https://qsecofr76.github.io/Astrolabio3D/

Astrolabio planisferico interattivo in **3D (Three.js / WebGL)** con componenti meccanici realmente muovibili, proiezione stereografica dal Polo Sud celeste, timpani dinamici per qualsiasi latitudine e vista esplosa assiale.

## Caratteristiche principali

- **Componenti 3D indipendenti e manipolabili**:
  - **Mater**: corpo in ottone con cavità interna, lembo frontale inciso a 24 ore romane e 360°, trono (*kursi*) scolpito, anello di sospensione e dorso completo (4 quadranti di altezza 0°–90°, anello zodiacale, anello calendario, quadrato delle ombre *Umbra Recta / Umbra Versa*, archi delle ore ineguali).
  - **Timpano dinamico**: ricalcolato in tempo reale in vera proiezione stereografica per qualsiasi latitudine (`20°N – 65°N`, con preset per Venezia, Milano, Firenze, Roma, Palermo, Fès, Parigi, Londra) completo di orizzonte, almucantarat ogni 5°, azimut ogni 15°, linea del crepuscolo (-18°), tropici, equatore e ore ineguali.
  - **Rete**: traforo 3D con anello eccentrico dell'Eclittica (geometria stereografica esatta), cursore dorato del Sole e **24 puntatori stellari reali** (Sirio, Arturo, Vega, Capella, Rigel, Procione, Betelgeuse, Altair, Aldebaran, Spica, ecc.) cliccabili per leggerne coordinate, altezza e azimut istantanei.
  - **Regolo (Ostensore)**: lancetta frontale indipendente sul Lembo.
  - **Alidada**: barra di mira posteriore indipendente con due pinnule verticali forate.
  - **Perno centrale (*Al-Qutb*) e Cavallino (*Al-Faras*)**: estraibili nella vista esplosa.
- **Manipolazione diretta 3D**:
  - Trascina direttamente **Rete**, **Regolo** o **Alidada** con il mouse/touch per ruotarli attorno all'asse centrale.
  - **Vista Esplosa Assiale** (`0%–100%`) per separare tutti i 6 strati nello spazio 3D e continuare a ruotarli.
  - **Capovolgimento Fronte/Retro** (`F`) e 5 preset di inquadratura.
  - **Sincronizzazione astronomica** (*Allinea al Sole*, *Adesso*, *Anima Giorno*) e grafico 2D dell'altezza solare.

## Come avviare il progetto

Essendo un'applicazione web a moduli ES (`import`/`export`), va aperta tramite un piccolo server HTTP locale:

- **Su Windows**: fai doppio clic su `avvia-astrolabio.bat` (avvia un server locale sulla porta `8080` e apre automaticamente il browser).
- **Da terminale**:
  ```powershell
  cd D:\ProgettiVari\Astrolabio
  python -m http.server 8080
  ```
  Poi apri `http://localhost:8080` nel browser.

## Struttura dei file

- `index.html` — Interfaccia laboratorio e importmap Three.js r160
- `css/style.css` — Stile osservatorio / museo
- `js/astronomy.js` — Motore astronomico, proiezione stereografica e catalogo di 24 stelle J2000
- `js/textures.js` — Generatore procedurale ad alta risoluzione delle incisioni (Lembo, Timpano dinamico, Dorso)
- `js/astrolabe3d.js` — Scena 3D Three.js, geometrie procedurali, raycasting drag-to-rotate e vista esplosa
- `js/main.js` — Controller UI, telemetria live, curva solare 2D e animazione
- `avvia-astrolabio.bat` — Avvio rapido locale su Windows
