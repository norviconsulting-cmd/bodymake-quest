import { useEffect, useMemo, useState } from 'react';

type TaskKey =
  | 'weight'
  | 'protein'
  | 'avoidFoods'
  | 'exercise'
  | 'noNightSnack';

type LegacyTaskKey = 'walk' | 'training';

type Task = {
  key: TaskKey;
  label: string;
  shortLabel: string;
};

type DailyEntry = {
  date: string;
  tasks: Record<TaskKey, boolean>;
  weightKg?: number;
};

type SavedDailyEntry = {
  date: string;
  tasks?: Partial<Record<TaskKey | LegacyTaskKey, boolean>>;
  weightKg?: number;
};

type SavedQuestData = {
  startDate?: string;
  entries?: Record<string, SavedDailyEntry>;
};

type QuestData = {
  startDate: string;
  entries: Record<string, DailyEntry>;
};

const TASKS: Task[] = [
  { key: 'weight', label: '体重を記録', shortLabel: '体重' },
  { key: 'protein', label: 'タンパク質を意識できた', shortLabel: 'タンパク質' },
  { key: 'avoidFoods', label: '揚げ物・菓子パン・ラーメンを避けた', shortLabel: 'NG回避' },
  {
    key: 'exercise',
    label: '筋トレまたは30分以上ウォーキングを実施した',
    shortLabel: '運動',
  },
  { key: 'noNightSnack', label: '夜の間食をしなかった', shortLabel: '夜食なし' },
];

const STORAGE_KEY = 'bodymake-quest-v1';
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const QUEST_DAYS = 56;
const TASK_XP = 10;
const LEVEL_STEP = 100;

const emptyTasks = (): Record<TaskKey, boolean> => ({
  weight: false,
  protein: false,
  avoidFoods: false,
  exercise: false,
  noNightSnack: false,
});

const toDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseDateKey = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const addDays = (dateKey: string, days: number) => {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
};

const getDayIndex = (startDate: string, activeDate: string) => {
  const start = parseDateKey(startDate).getTime();
  const active = parseDateKey(activeDate).getTime();
  return Math.max(0, Math.min(QUEST_DAYS - 1, Math.floor((active - start) / MS_PER_DAY)));
};

const formatShortDate = (dateKey: string) => {
  const date = parseDateKey(dateKey);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

const createEntry = (date: string): DailyEntry => ({
  date,
  tasks: emptyTasks(),
});

const normalizeEntry = (date: string, savedEntry?: SavedDailyEntry): DailyEntry => {
  const savedTasks = savedEntry?.tasks ?? {};

  return {
    date,
    weightKg: savedEntry?.weightKg,
    tasks: {
      weight: Boolean(savedTasks.weight),
      protein: Boolean(savedTasks.protein),
      avoidFoods: Boolean(savedTasks.avoidFoods),
      exercise: Boolean(savedTasks.exercise || savedTasks.walk || savedTasks.training),
      noNightSnack: Boolean(savedTasks.noNightSnack),
    },
  };
};

const loadQuestData = (): QuestData => {
  const today = toDateKey(new Date());

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as SavedQuestData;
      const entries = Object.fromEntries(
        Object.entries(parsed.entries ?? {}).map(([date, entry]) => [
          date,
          normalizeEntry(date, entry),
        ]),
      );

      return {
        startDate: parsed.startDate || today,
        entries,
      };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  return {
    startDate: today,
    entries: {},
  };
};

function App() {
  const [questData, setQuestData] = useState<QuestData>(() => loadQuestData());
  const [activeDate, setActiveDate] = useState(() => toDateKey(new Date()));
  const [weightInput, setWeightInput] = useState('');

  const clampedActiveDate = useMemo(() => {
    const minDate = questData.startDate;
    const maxDate = addDays(questData.startDate, QUEST_DAYS - 1);
    if (activeDate < minDate) return minDate;
    if (activeDate > maxDate) return maxDate;
    return activeDate;
  }, [activeDate, questData.startDate]);

  const activeEntry = questData.entries[clampedActiveDate] ?? createEntry(clampedActiveDate);
  const dayIndex = getDayIndex(questData.startDate, clampedActiveDate);
  const weekIndex = Math.floor(dayIndex / 7);
  const questProgress = Math.round(((dayIndex + 1) / QUEST_DAYS) * 100);

  const allEntries = useMemo(() => {
    return Array.from({ length: QUEST_DAYS }, (_, index) => {
      const date = addDays(questData.startDate, index);
      return questData.entries[date] ?? createEntry(date);
    });
  }, [questData]);

  const totalCompletedTasks = allEntries.reduce(
    (sum, entry) => sum + TASKS.filter((task) => entry.tasks[task.key]).length,
    0,
  );
  const totalXp = totalCompletedTasks * TASK_XP;
  const level = Math.floor(totalXp / LEVEL_STEP) + 1;
  const xpIntoLevel = totalXp % LEVEL_STEP;
  const todayCompleted = TASKS.filter((task) => activeEntry.tasks[task.key]).length;

  const weekEntries = allEntries.slice(weekIndex * 7, weekIndex * 7 + 7);
  const weeklyCompleted = weekEntries.reduce(
    (sum, entry) => sum + TASKS.filter((task) => entry.tasks[task.key]).length,
    0,
  );
  const weeklyTotal = weekEntries.length * TASKS.length;
  const weeklyRate = Math.round((weeklyCompleted / weeklyTotal) * 100);

  const weightPoints = allEntries
    .filter((entry) => typeof entry.weightKg === 'number')
    .map((entry, index) => ({
      date: entry.date,
      label: formatShortDate(entry.date),
      weight: entry.weightKg as number,
      day: allEntries.findIndex((candidate) => candidate.date === entry.date),
      index,
    }));

  const latestWeight = weightPoints.at(-1)?.weight;
  const firstWeight = weightPoints.at(0)?.weight;
  const weightDiff =
    typeof latestWeight === 'number' && typeof firstWeight === 'number'
      ? latestWeight - firstWeight
      : undefined;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(questData));
  }, [questData]);

  useEffect(() => {
    setWeightInput(activeEntry.weightKg ? String(activeEntry.weightKg) : '');
  }, [activeEntry.weightKg, clampedActiveDate]);

  const updateEntry = (updater: (entry: DailyEntry) => DailyEntry) => {
    setQuestData((current) => {
      const entry = current.entries[clampedActiveDate] ?? createEntry(clampedActiveDate);
      const nextEntry = updater(entry);
      return {
        ...current,
        entries: {
          ...current.entries,
          [clampedActiveDate]: nextEntry,
        },
      };
    });
  };

  const toggleTask = (taskKey: TaskKey) => {
    updateEntry((entry) => ({
      ...entry,
      tasks: {
        ...entry.tasks,
        [taskKey]: !entry.tasks[taskKey],
      },
    }));
  };

  const saveWeight = (value: string) => {
    setWeightInput(value);
    const parsed = Number(value);

    updateEntry((entry) => ({
      ...entry,
      weightKg: value.trim() === '' || Number.isNaN(parsed) ? undefined : parsed,
      tasks: {
        ...entry.tasks,
        weight: value.trim() !== '' && !Number.isNaN(parsed),
      },
    }));
  };

  const moveDate = (offset: number) => {
    setActiveDate((current) => addDays(current, offset));
  };

  const resetQuest = () => {
    const confirmed = window.confirm('8週間クエストを最初から始めますか？保存済みデータは消えます。');
    if (!confirmed) return;

    const today = toDateKey(new Date());
    setQuestData({ startDate: today, entries: {} });
    setActiveDate(today);
  };

  return (
    <main className="appShell">
      <section className="hero">
        <div>
          <p className="eyebrow">8週間プロジェクト</p>
          <h1>8週間ボディメイククエスト</h1>
          <p className="heroCopy">
            食事制限が苦手でも続けやすい、毎日の小さな勝利を積み上げるMVPです。
          </p>
        </div>
        <div className="levelBadge" aria-label={`現在レベル${level}`}>
          <span>LV</span>
          <strong>{level}</strong>
        </div>
      </section>

      <section className="statusGrid" aria-label="クエスト状況">
        <article className="statusCard">
          <span>累計EXP</span>
          <strong>{totalXp}</strong>
          <div className="meter">
            <span style={{ width: `${xpIntoLevel}%` }} />
          </div>
          <small>次のレベルまで {LEVEL_STEP - xpIntoLevel} EXP</small>
        </article>
        <article className="statusCard">
          <span>進行</span>
          <strong>{dayIndex + 1}/56日</strong>
          <div className="meter alt">
            <span style={{ width: `${questProgress}%` }} />
          </div>
          <small>Week {weekIndex + 1}</small>
        </article>
      </section>

      <section className="datePanel">
        <button className="iconButton" onClick={() => moveDate(-1)} aria-label="前の日">
          ‹
        </button>
        <div>
          <p>Day {dayIndex + 1}</p>
          <h2>{formatShortDate(clampedActiveDate)}</h2>
        </div>
        <button className="iconButton" onClick={() => moveDate(1)} aria-label="次の日">
          ›
        </button>
      </section>

      <section className="panel">
        <div className="sectionHeader">
          <div>
            <p className="eyebrow">今日のタスク</p>
            <h2>
              {todayCompleted}/{TASKS.length} 達成
            </h2>
          </div>
          <span className="xpPill">+{todayCompleted * TASK_XP} EXP</span>
        </div>

        <label className={`weightInput ${activeEntry.tasks.weight ? 'isDone' : ''}`}>
          <span className="checkMark">{activeEntry.tasks.weight ? '✓' : ''}</span>
          <span>体重を記録</span>
          <input
            type="number"
            inputMode="decimal"
            min="40"
            max="160"
            step="0.1"
            value={weightInput}
            onChange={(event) => saveWeight(event.target.value)}
            placeholder="74.0"
            aria-label="体重を入力"
          />
          <b>kg</b>
        </label>

        <div className="taskList">
          {TASKS.filter((task) => task.key !== 'weight').map((task) => (
            <button
              key={task.key}
              className={`taskButton ${activeEntry.tasks[task.key] ? 'isDone' : ''}`}
              onClick={() => toggleTask(task.key)}
              aria-pressed={activeEntry.tasks[task.key]}
            >
              <span className="checkMark">{activeEntry.tasks[task.key] ? '✓' : ''}</span>
              <span>{task.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="sectionHeader">
          <div>
            <p className="eyebrow">週間達成率</p>
            <h2>{weeklyRate}%</h2>
          </div>
          <span className="weekPill">Week {weekIndex + 1}</span>
        </div>
        <div className="weekBars" aria-label="週間達成率">
          {weekEntries.map((entry) => {
            const completed = TASKS.filter((task) => entry.tasks[task.key]).length;
            const height = Math.max(8, Math.round((completed / TASKS.length) * 100));
            return (
              <button
                key={entry.date}
                className={`dayBar ${entry.date === clampedActiveDate ? 'active' : ''}`}
                onClick={() => setActiveDate(entry.date)}
                aria-label={`${formatShortDate(entry.date)} ${completed}個達成`}
              >
                <span style={{ height: `${height}%` }} />
                <small>{formatShortDate(entry.date)}</small>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="sectionHeader">
          <div>
            <p className="eyebrow">体重推移</p>
            <h2>
              {typeof latestWeight === 'number' ? `${latestWeight.toFixed(1)}kg` : '未記録'}
            </h2>
          </div>
          <span className={`trendPill ${weightDiff && weightDiff < 0 ? 'good' : ''}`}>
            {typeof weightDiff === 'number'
              ? `${weightDiff > 0 ? '+' : ''}${weightDiff.toFixed(1)}kg`
              : '開始待ち'}
          </span>
        </div>
        <WeightChart points={weightPoints} />
      </section>

      <section className="panel compact">
        <div className="sectionHeader">
          <div>
            <p className="eyebrow">クエスト設計</p>
            <h2>週2〜3回筋トレ向け</h2>
          </div>
        </div>
        <div className="strategyList">
          <span>タンパク質を先に決める</span>
          <span>避ける食品は3つに固定</span>
          <span>筋トレしない日は30分歩く</span>
          <span>夜の間食をボス戦扱い</span>
        </div>
      </section>

      <button className="resetButton" onClick={resetQuest}>
        クエストをリセット
      </button>
    </main>
  );
}

type WeightChartProps = {
  points: Array<{
    date: string;
    label: string;
    weight: number;
    day: number;
  }>;
};

function WeightChart({ points }: WeightChartProps) {
  if (points.length < 2) {
    return (
      <div className="emptyChart">
        <strong>2日分以上の体重でグラフ表示</strong>
        <span>まずは今日の体重を記録しましょう。</span>
      </div>
    );
  }

  const weights = points.map((point) => point.weight);
  const minWeight = Math.min(...weights) - 0.5;
  const maxWeight = Math.max(...weights) + 0.5;
  const range = Math.max(1, maxWeight - minWeight);
  const width = 320;
  const height = 160;
  const padding = 22;

  const toX = (day: number) => padding + (day / (QUEST_DAYS - 1)) * (width - padding * 2);
  const toY = (weight: number) =>
    height - padding - ((weight - minWeight) / range) * (height - padding * 2);

  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${toX(point.day)} ${toY(point.weight)}`)
    .join(' ');

  return (
    <div className="chartWrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="体重推移グラフ">
        <line x1={padding} y1={padding} x2={padding} y2={height - padding} className="axis" />
        <line
          x1={padding}
          y1={height - padding}
          x2={width - padding}
          y2={height - padding}
          className="axis"
        />
        <path d={path} className="weightLine" />
        {points.map((point) => (
          <g key={point.date}>
            <circle cx={toX(point.day)} cy={toY(point.weight)} r="4.5" className="weightDot" />
            <text x={toX(point.day)} y={toY(point.weight) - 9} textAnchor="middle">
              {point.weight.toFixed(1)}
            </text>
          </g>
        ))}
      </svg>
      <div className="chartLabels">
        <span>{points[0].label}</span>
        <span>{points.at(-1)?.label}</span>
      </div>
    </div>
  );
}

export default App;
