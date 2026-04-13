import './styles/global.css';
import { App } from './app/App';

const mountNode = document.getElementById('app');

if (!mountNode) {
  throw new Error('Missing #app mount node.');
}

const app = new App(mountNode);
app.bootstrap().catch((error) => {
  console.error('Failed to bootstrap app:', error);
});
