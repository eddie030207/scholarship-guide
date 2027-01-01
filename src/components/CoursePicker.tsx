import { useMemo, useState } from 'react';
import { PICK_TERMS, pickTermsFor, type Answers, type PickTerm } from '../lib/answers.ts';
import { courseData } from '../lib/data.ts';
import type { CourseInfo, Department } from '../lib/types.ts';
import { Icon } from './icons.tsx';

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
  const [onlyPicked, setOnlyPicked] = useState(false);
  const courses = useMemo(() => coursesFor(departments), [departments.join()]);
  const count = courses.filter((course) => picks[course.id]).length;
  const shown = courses.filter(
    (course) =>
      (!onlyPicked || count === 0 || picks[course.id]) &&
      [course.name, ...(course.aliases ?? [])].some((name) => squeeze(name).includes(squeeze(query))),
  );

  const toggle = (id: string, term: PickTerm) => {
    const { [id]: current, ...others } = picks;
    onChange(current === term ? others : { ...others, [id]: term });
  };

  return (
    <>
      <div className="course-tools">
        <label className="search">
          <Icon name="search" />
          <span className="visually-hidden">과목 이름으로 찾기</span>
          <input
            type="search"
            placeholder="과목 이름으로 찾기"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {count > 0 && (
          <label className="switch">
            <input type="checkbox" checked={onlyPicked} onChange={(event) => setOnlyPicked(event.target.checked)} />
            <span>고른 {count}과목만</span>
          </label>
        )}
      </div>
      {GROUPS.map(({ kind, title }) => {
        const group = shown.filter((course) => course.kind === kind);
        return group.length === 0 ? null : (
          <section key={kind} className="courses">
            <h2>{title}</h2>
            <ul>
              {group.map((course) => (
                <li key={course.id} data-picked={picks[course.id] ? '' : undefined}>
                  <span>{course.name}</span>
                  <span className="terms" role="group" aria-label={`${course.name} 들은 시기`}>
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
      {shown.length === 0 && <p className="quiet">부트캠프에서 인정하는 과목 중에는 없습니다.</p>}
    </>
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
