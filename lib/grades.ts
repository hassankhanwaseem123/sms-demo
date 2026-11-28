import { DEFAULT_GRADE_RANGES } from './constants';

export interface GradeRange {
  grade: string;
  min: number;
  max: number;
  point: number;
  remark?: string;
}

export function gradeFor(percent: number, ranges: GradeRange[] = DEFAULT_GRADE_RANGES) {
  const safeRanges = ranges?.length ? ranges : DEFAULT_GRADE_RANGES;
  const match = safeRanges.find((r) => percent >= r.min && percent <= r.max);
  return (
    match ?? {
      grade: percent >= 40 ? 'D' : 'F',
      min: 0,
      max: 100,
      point: percent >= 40 ? 2 : 0,
      remark: '',
    }
  );
}

export function resultSummary(percent: number, ranges?: GradeRange[]) {
  const g = gradeFor(percent, ranges);
  return { grade: g.grade, gradePoint: g.point, remark: g.remark ?? '' };
}

export function rankResults<T extends { studentId: string; percentage: number }>(rows: T[]) {
  const sorted = [...rows].sort((a, b) => b.percentage - a.percentage);
  let lastPercent = Number.NaN;
  let lastRank = 0;
  return sorted.map((row, index) => {
    const rank = row.percentage === lastPercent ? lastRank : index + 1;
    lastPercent = row.percentage;
    lastRank = rank;
    return { ...row, rank };
  });
}
