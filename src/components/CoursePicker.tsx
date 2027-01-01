import { useMemo, useState } from 'react';
import { PICK_TERMS, pickTermsFor, type Answers, type PickTerm } from '../lib/answers.ts';
import { courseData } from '../lib/data.ts';
import type { CourseInfo, Department } from '../lib/types.ts';

interface Props {
  departments: Department[];
  picks: Answers['picks'];
  onChange: (picks: Answers['picks']) => void;
}

const GROUPS: { kind: CourseInfo['kind']; title: string }[] = [
  { kind: 'regular', title: '교과형 과목' },
  { kind: 'immersion', title: '몰입형 과목(계절학기 PBL)' },
];

const squeeze = (text: string) => text.replace(/\s/g, '').toLowerCase();

/** 과목마다 들은 시기를 한 번에 고른다. 고른 단추를 다시 누르면 지워진다. */
export function CoursePicker({ departments, picks, onChange }: Props) {
  const [query, setQuery] = useState('');
  const courses = useMemo(() => coursesFor(departments), [departments.join()]);
  const shown = courses.filter((course) =>
    [course.name, ...(course.aliases ?? [])].some((name) => squeeze(name).includes(squeeze(query))),
  );
  const picked = courses.filter((course) => picks[course.id]);

  const toggle = (id: string, term: PickTerm) => {
    const { [id]: current, ...others } = picks;
    onChange(current === term ? others : { ...others, [id]: term });
  };

  return (
    <div className="courses">
      <p className="hint">
        들은 시기를 누르세요. 다시 누르면 지워집니다. F를 받았거나 수강을 취소한 과목은 빼 주세요.
      </p>
      <div className="course-search">
        <label>
          <span className="visually-hidden">과목 이름으로 찾기</span>
          <input
            type="search"
            placeholder="과목 이름으로 찾기"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <span aria-live="polite">{picked.length}과목 선택</span>
      </div>
      {picked.length > 0 && (
        <ul className="picked" aria-label="고른 과목">
          {picked.map((course) => (
            <li key={course.id}>
              <button type="button" onClick={() => toggle(course.id, picks[course.id])}>
                {course.name} <small>{PICK_TERMS[picks[course.id]].label}</small>
                <span className="visually-hidden">지우기</span>
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="course-list">
        {GROUPS.map(({ kind, title }) => {
          const group = shown.filter((course) => course.kind === kind);
          return group.length === 0 ? null : (
            <section key={kind}>
              <h3>{title}</h3>
              <ul>
                {group.map((course) => (
                  <li key={course.id} data-picked={picks[course.id] ? '' : undefined}>
                    <span>{course.name}</span>
                    <span className="course-terms" role="group" aria-label={`${course.name} 들은 시기`}>
                      {pickTermsFor(kind).map((term) => (
                        <button
                          key={term}
                          type="button"
                          aria-pressed={picks[course.id] === term}
                          onClick={() => toggle(course.id, term)}
                        >
                          {PICK_TERMS[term].label}
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {shown.length === 0 && <p className="hint">부트캠프에서 인정하는 과목 중에는 없습니다.</p>}
      </div>
    </div>
  );
}

/** 고른 학과로 신청할 수 있는 트랙의 과목만 가나다순으로 모은다. */
function coursesFor(departments: Department[]): CourseInfo[] {
  const tracks = courseData.tracks.filter((track) =>
    track.departments.some((department) => departments.includes(department)),
  );
  const ids = new Set([
    ...tracks.flatMap((track) => Object.values(track.courses).flat()),
    ...courseData.unclear
      .filter((item) => tracks.some((track) => item.trackIds.includes(track.id)))
      .map((item) => item.courseId),
  ]);
  return courseData.courses
    .filter((course) => ids.has(course.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}
