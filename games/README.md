# games/

This folder is for **your own games** built on the engine. Everything in it except this README is git-ignored, so your games stay private and out of the open-source repo.

Each game is a Bun workspace package, so it can import `@voxel/engine` straight from source with hot reload, just like `examples/sandbox`.

## Create a game

```bash
cp -r examples/sandbox games/my-game
```

Then in `games/my-game/package.json`, set `"name": "my-game"`, and run:

```bash
bun install
bun run --filter my-game dev
```

## Version control for your game

Since `games/*` is ignored here, give each game its own repository:

```bash
cd games/my-game
git init
```

The nested repo is independent of the engine repo.
