import { describe, expect, it } from 'vitest';
import { hitTestPlace, screenToTile, WORLD_HEIGHT, WORLD_WIDTH, worldTileToScreen } from './world-engine';

describe('pixel world map coordinates', () => {
  it('maps the island centre back to a walkable tile', () => {
    const p = worldTileToScreen(9,9);
    expect(screenToTile(p.x, p.y)).toEqual({ col: 9, row: 9 });
  });

  it('rejects clicks outside the island', () => {
    expect(screenToTile(8, 8)).toBeNull();
    expect(WORLD_WIDTH).toBe(720);
    expect(WORLD_HEIGHT).toBe(460);
  });

  it('resolves the mailbox before the nearby cottage hit area', () => {
    const mailbox = worldTileToScreen(7,5);
    const home = worldTileToScreen(8,4);
    expect(hitTestPlace(mailbox.x, mailbox.y - 20 * 1.34)).toBe('mailbox');
    expect(hitTestPlace(home.x, home.y - 48 * 1.34)).toBe('home');
  });
});
