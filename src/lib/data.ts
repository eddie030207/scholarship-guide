// 화면에서 쓰는 규칙 데이터다. 내용을 고치려면 data 폴더의 JSON만 고치면 된다.
import coursesJson from '../../data/courses.json';
import programsJson from '../../data/programs.json';
import sourcesJson from '../../data/sources.json';
import type { CourseData, Level, ProgramData, Source } from './types.ts';

export const courseData = coursesJson as CourseData;
export const programData = programsJson as ProgramData;
export const sources = sourcesJson.sources as Source[];
export const checkedAt = sourcesJson.checkedAt;

export const courseName = (id: string) => courseData.courses.find((course) => course.id === id)!.name;
export const trackOf = (id: string) => courseData.tracks.find((track) => track.id === id)!;
export const modelName = (id: string) =>
  Object.values(courseData.models).flat().find((model) => model.id === id)!.name;
export const sourceOf = (id: string) => sources.find((source) => source.id === id)!;
export const conflictOf = (id: string) => programData.conflicts.find((conflict) => conflict.id === id)!;
export const documentOf = (id: string) => programData.documents.find((document) => document.id === id)!;
export const contactOf = (id: string) => programData.contacts.find((contact) => contact.id === id)!;
export const evidenceOf = (ruleId: string, level: Level | null) =>
  programData.rules[ruleId].evidence.filter((item) => !item.level || item.level === level);
export const programOf = (id: string) => programData.programs.find((program) => program.id === id)!;
