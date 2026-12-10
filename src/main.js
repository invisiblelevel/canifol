import { mount } from 'svelte';
import './app.css';
import './lib/stores/uiScale.svelte.js';
import App from './App.svelte';

const app = mount(App, {
  target: document.getElementById('app')
});

export default app;