import { BlockRegistry, Engine } from '@voxel/engine';
import { registerBlocks } from './blocks';
import { FlyController } from './FlyController';
import { TerrainGenerator } from './TerrainGenerator';

/** 10 cm voxels. Everything else (positions, speeds, distances) is in meters. */
const VOXEL_SIZE = 0.1;

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing <canvas id="game">');

const blocks = new BlockRegistry();
const ids = registerBlocks(blocks);

const engine = new Engine({
  canvas,
  blocks,
  generator: new TerrainGenerator(ids, { voxelSize: VOXEL_SIZE }),
  voxelSize: VOXEL_SIZE,
  viewDistance: 48,
  verticalViewDistance: 16,
});

engine.camera.position.set([0, 8, 0]);
engine.use(new FlyController());
engine.start();
