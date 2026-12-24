import { describe, expect, it } from 'vitest';

import { cachedClasses } from '../src/entities/jar-classes.ts';

import type { ClassSource } from '../src/entities/jar-classes.ts';

function countingSource(): { source: ClassSource; reads: string[]; } {
	const reads: string[] = [];
	return {
		reads,
		source: {
			list: async () => ['a/B', 'a/C'],
			read: async (name) => {
				reads.push(name);
				return name === 'a/B' ? new Uint8Array([1]) : null;
			},
			close: async () => {},
		},
	};
}

describe('cachedClasses', () => {
	it('reads a class once however it is spelled or overlapped', async () => {
		const { source, reads } = countingSource();
		const cached = cachedClasses(source);
		const [slashed, dotted] = await Promise.all([cached.read('a/B'), cached.read('a.B')]);
		expect(dotted).toBe(slashed);
		expect(await cached.read('a/B')).toBe(slashed);
		expect(reads).toEqual(['a/B']);
	});

	it('remembers a class the source does not have', async () => {
		const { source, reads } = countingSource();
		const cached = cachedClasses(source);
		expect(await cached.read('a/Missing')).toBeNull();
		expect(await cached.read('a/Missing')).toBeNull();
		expect(reads).toEqual(['a/Missing']);
	});

	it('hands each caller its own listing', async () => {
		const cached = cachedClasses(countingSource().source);
		const names = await cached.list();
		names.pop();
		expect(await cached.list()).toEqual(['a/B', 'a/C']);
	});
});
