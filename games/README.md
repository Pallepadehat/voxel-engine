# games/

This folder is for **your own games** built on the engine. Everything in it except this README is git-ignored, so your games stay private and out of the open-source repo.

Games are standalone projects, not workspace packages, so nothing about them leaks into the repo's lockfile. They still import `@voxel/engine` straight from `packages/engine/src` (with hot reload) through the `paths` setting in `tsconfig.base.json`.

## Create a game

```bash
cp -r examples/sandbox games/my-game
cd games/my-game
```

In `package.json`, set `"name": "my-game"` and remove the `@voxel/engine` dependency (it resolves through `paths`). Then:

```bash
bun run dev
```

If the game needs its own npm packages, run `bun add <package>` inside its folder. It gets its own `node_modules` and lockfile.

## Version control for your game

Since `games/*` is ignored here, give each game its own repository:

```bash
cd games/my-game
git init
```

The nested repo is independent of the engine repo.
