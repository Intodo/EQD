# LQ Calculator - BED & EQD2 Calculator

A responsive web application for calculating the Biologically Effective Dose (BED) and the Equivalent Dose in 2 Gy fractions (EQD2) with the Linear Quadratic (LQ) model in radiobiology.

Live: https://intodo.github.io/EQD/

## Features

### Core functionality
- **BED and EQD2** for each schedule and for the sum of all schedules
- **Two α/β ratios side by side**: 10 and 3 to begin with; each field has presets for Tumor (10), Late effects (3) and Spinal cord (2) and takes any other value
- **Up to four schedules**: two are there from the start, a third and a fourth can be added, and any of them can be switched in or out of the total
- **Either way round**: enter fractions and dose per fraction, or type a total dose and get the dose per fraction
- **Dose scale**: EQD2 at both ratios and the physical dose of the schedules on one axis

### Works everywhere
- **Phone, tablet, desktop**: on small screens both totals stay docked at the bottom
- **Installable**: can be added to the home screen as a web app
- **Offline**: works without a connection after the first visit
- **Light and dark**: follows the system setting
- **No third-party requests**: fonts and icons are part of the site

## Usage

1. **Enter a schedule**: tap the keys for common values or type the numbers.
   Fractions × dose per fraction = total dose. Blue numbers are calculated.
   If you type the total dose instead, the dose per fraction follows from it.
2. **Choose α/β**: each of the two dark fields has its own ratio. Tap a preset or type a value.
3. **Read the result**: EQD2 and BED for both ratios next to each schedule, the totals in the dark fields.
4. **Fill in the second schedule** to sum two courses, or add a third and a fourth. The "In total"
   switch leaves a schedule out of the sum without deleting it, which is handy for comparing alternatives.

Results update as you type. "Clear all" empties the schedules.

### Keyboard shortcuts
- `Ctrl/Cmd + 1/2/3/4`: switch schedule 1/2/3/4 in or out of the total
- `Enter`: leave the current field

## Technical details

### LQ model equations
- **BED = D × (1 + d/(α/β))**
  - D = total dose
  - d = dose per fraction
  - α/β = alpha/beta ratio

- **EQD2 = BED / (1 + 2/(α/β))**
  - Converts to the equivalent dose in 2 Gy fractions

A total adds the BED of every schedule that is switched on and converts the sum to EQD2.
The two α/β fields work out the same schedules, each with its own ratio. Overall treatment
time, repopulation and recovery between courses are not part of this model.

### Numbers
- Calculations run at full precision; only the display is rounded.
- BED and EQD2 are shown with one decimal, rounded half up (8.85 becomes 8.9).
- The decimal point and the decimal comma are both accepted.

### Browser support
Current versions of Chrome, Edge, Firefox and Safari, including iOS Safari and Chrome on Android.

## Installation

### Local development
1. Clone or download the files
2. Open `index.html` in a browser, or serve the folder with any static web server
   (offline support needs `http://localhost` or HTTPS)

### Web deployment
Upload all files to any static host. All paths are relative, so the site also works in a
sub-folder such as `https://user.github.io/EQD/`.

### Mobile installation
1. Open the website on your phone
2. Choose "Add to Home Screen" (iOS) or "Install app" (Android)

## File structure
```
├── index.html          # Page
├── styles.css          # Design
├── script.js           # Calculator logic and page behaviour
├── sw.js               # Service worker (offline support)
├── manifest.json       # Web app manifest
├── favicon.ico
├── icons/              # App icons
└── fonts/              # Barlow Semi Condensed, STIX Two Text (italic) and their licences
```

## Credits

Typefaces: [Barlow Semi Condensed](https://github.com/jpt/barlow) by Jeremy Tribby and
[STIX Two Text](https://github.com/stipub/stixfonts) by the STIX Fonts Project, both under the
SIL Open Font License 1.1 (see `fonts/`).

## Medical disclaimer

This calculator is for educational and clinical reference purposes. Always verify calculations and consult with qualified medical professionals for clinical decisions.

## License

Free for medical and educational use.

---

**Based on the Linear Quadratic Model for Radiobiology**
*Compatible with the original LQ calc Android app functionality*
