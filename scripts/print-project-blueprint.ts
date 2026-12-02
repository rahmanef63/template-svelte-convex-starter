import { readFileSync } from 'node:fs';
import { createBlueprint, type BlueprintInput } from './project-blueprint';

const inputFile = process.argv[2];
if (!inputFile)
	throw new Error('Usage: bun scripts/print-project-blueprint.ts <public-project.json>');
const input = JSON.parse(readFileSync(inputFile, 'utf8')) as BlueprintInput;
console.log(JSON.stringify(createBlueprint(input), null, 2));
