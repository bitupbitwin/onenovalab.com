import type { Story, Question } from './types';
import type { Persona } from './personas';

export const personas: readonly Persona[] = [];
export const personaById = (id: string) => personas.find(persona => persona.id === id);
export const demoStories: readonly Story[] = [];
export const demoQuestions: readonly Question[] = [];
