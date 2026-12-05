// The demo's schema delta is refused at upsert unless each scoped type names an
// edge and that relationship is declared (startsim-iv18p).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const delta = JSON.parse(readFileSync('local-stack/demo/project-sources.schema.json', 'utf8'));

describe('per-project sources schema delta', () => {
  it.each(['source', 'news_item'])('declares %s with an edge to its project', (key) => {
    const type = delta.types.find((t: { key: string }) => t.key === key);
    expect(type.config.scope).toEqual({ path_attribute: 'scope_path', edge: `${key}_in_scope` });
    expect(delta.relationships).toContainEqual(
      expect.objectContaining({ key: `${key}_in_scope`, source_type: key, target_type: 'scope' }),
    );
  });
});
