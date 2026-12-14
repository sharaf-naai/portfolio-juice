import '@fontsource/anton/latin-400.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/manrope/latin-800.css';
import '@fontsource/caveat/latin-500.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/hero.css';
import './styles/band.css';
import './styles/features.css';
import './styles/lineup.css';

import { renderHero } from './sections/hero';
import { renderBand } from './sections/band';
import { renderFeatures } from './sections/features';
import { renderLineup } from './sections/lineup';

const app = document.getElementById('app')!;
app.innerHTML = renderHero() + renderBand() + renderFeatures() + renderLineup();
