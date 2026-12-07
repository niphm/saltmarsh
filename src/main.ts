import { mount } from 'svelte';
// Fonts are served with the app (no third-party requests). Source Serif 4 is the variable font with
// its optical-size axis, as in the approved design.
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource-variable/source-serif-4/opsz.css';
import './styles/base.css';
import App from './App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('No #app element');

export default mount(App, { target });
