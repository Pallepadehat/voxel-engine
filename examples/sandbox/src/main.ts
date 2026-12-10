import { VERSION } from '@voxel/engine';

// Placeholder: replace with the real sandbox once the Engine exists.
const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing <canvas id="game">');

console.log(`@voxel/engine v${VERSION} is wired up`);
