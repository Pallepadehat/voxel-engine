export type BlockId = number;
export type RGB = readonly [r: number, g: number, b: number];

export interface BlockDefinition {
  readonly name: string;
  /** Color in 0..1. Replaced by textures in a later lesson. */
  readonly color: RGB;
  /** Blocks movement. Default: true */
  readonly solid?: boolean;
  /** Can be seen through. Default: false */
  readonly transparent?: boolean;
}

export interface Block {
  readonly id: BlockId;
  readonly name: string;
  readonly color: RGB;
  readonly solid: boolean;
  readonly transparent: boolean;
}

/** Id 0 is always air. A fresh Uint16Array is all zeros, so new chunks start empty. */
export const AIR: BlockId = 0;

/** Ids are stored in a Uint16Array. */
const MAX_BLOCK_ID = 0xffff;

export class BlockRegistry {
  private readonly byId: Block[] = [];
  private readonly byName = new Map<string, Block>();

  constructor() {
    this.register({ name: 'air', color: [0, 0, 0], solid: false, transparent: true });
  }

  register(definition: BlockDefinition): BlockId {
    if (this.byName.has(definition.name)) {
      throw new Error(`Block "${definition.name}" is already registered`);
    }
    if (this.byId.length > MAX_BLOCK_ID) {
      throw new Error('Block registry is full');
    }

    const block: Block = {
      id: this.byId.length,
      name: definition.name,
      color: definition.color,
      solid: definition.solid ?? true,
      transparent: definition.transparent ?? false,
    };

    this.byId.push(block);
    this.byName.set(block.name, block);
    return block.id;
  }

  get(id: BlockId): Block {
    const block = this.byId[id];
    if (!block) throw new Error(`Unknown block id ${id}`);
    return block;
  }

  getByName(name: string): Block {
    const block = this.byName.get(name);
    if (!block) throw new Error(`Unknown block "${name}"`);
    return block;
  }

  /** Does this block stop movement and rays? */
  isSolid(id: BlockId): boolean {
    return this.byId[id]?.solid ?? false;
  }

  /** Hot path for meshing: does this block hide the faces behind it? */
  isOpaque(id: BlockId): boolean {
    const block = this.byId[id];
    if (!block) return false;
    return block.solid && !block.transparent;
  }

  get size(): number {
    return this.byId.length;
  }
}
