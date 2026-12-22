import { priorWeek, topics, type Quiz } from "./quiz";

type Model = { model_id: string; name: string };
export type Matrix = {
  category: { key: string };
  window: { to_week: string };
  surfaces: Model[];
  rows: {
    id: string;
    rank: number;
    name: string;
    slug: string;
    cells: { model_id: string; mentions: number; trials: number }[];
  }[];
};

export type Question = {
  question: { categories: string[] };
  week_start: string;
  responses: {
    model_id: string;
    status: string;
    entities: { id: string; rank: number; role: string }[];
  }[];
};

export class Missing extends Error {}

export type Edition = {
 category:{key:string}; week_start:string; previous_week:string|null;
 rankings:{id:string;rank:number;previous_rank:number|null}[];
};
export function prepare(matrices:Matrix[],results:Question[],editions:(Edition|null)[]=[]):Quiz {
  const week = matrices[0]?.window.to_week;
  const services = matrices[0]?.surfaces;
  if (
    !week ||
    new Date(week).getUTCDay() !== 0 ||
    services?.length !== 6 ||
    matrices.length !== topics.length
  )
    throw new Missing();

  const weekQuestions = results.filter((q) => q.week_start === week);
  const questionCount = weekQuestions.length;

  const choices = matrices.map((matrix, i) => {
    const key = topics[i][0];
    const answers = weekQuestions
      .filter((q) => q.question.categories.includes(key))
      .flatMap((q) => q.responses);
    const rows = matrix.rows.filter(
      (r) => r.rank >= 1 && r.rank <= 10 && r.name && r.slug,
    );
    if (
      matrix.category.key !== key ||
      matrix.window.to_week !== week ||
      rows.length < 4 ||
      !answers.length
    )
      throw new Missing();

    const byService = services.map(({ model_id }) => {
      const valid = answers.filter(
        (a) => a.model_id === model_id && a.status === "ok",
      );
      const first = valid.flatMap((a) =>
        a.entities
          .filter((e) => e.role === "answer" && e.rank === 1)
          .map((e) => e.id),
      );
      const values = rows.map((row) => {
        const cell = row.cells.find((c) => c.model_id === model_id);
        if (!cell || cell.trials < 1 || !Number.isFinite(cell.mentions))
          throw new Missing();
        return {
          mention: cell.mentions / cell.trials,
          top: first.filter((id) => id === row.id).length,
        };
      });
      const maxMention = Math.max(...values.map((v) => v.mention));
      const maxTop = Math.max(...values.map((v) => v.top));
      // 해당 AI가 1위를 제시하지 않은 경우 언급만으로 평가한다.
      return values.map((v) =>
        Math.round(
          100 *
            ((maxMention ? v.mention / maxMention : 0) * (maxTop ? 0.7 : 1) +
              (maxTop ? (0.3 * v.top) / maxTop : 0)),
        ),
      );
    });

    const totalMentionsOf = (row: Matrix["rows"][number]) =>
      services.reduce((sum, { model_id }) => {
        const cell = row.cells.find((c) => c.model_id === model_id);
        return sum + (cell && Number.isFinite(cell.mentions) ? cell.mentions : 0);
      }, 0);

    const topRow = rows.find((r) => r.rank === 1);
    if (!topRow) throw new Missing();
    const ed=editions[i];
    function prior(row: Matrix["rows"][number]){
      if (!ed || ed.category?.key!==key || ed.week_start!==week ||
          ed.previous_week!==priorWeek(week) || !Array.isArray(ed.rankings)) return {};
      const n=ed.rankings.find(v=>v.id===row.id && v.rank===row.rank)?.previous_rank;
      return typeof n==="number" && Number.isSafeInteger(n) && n>0 ? {previousRank:n} : {};
    }
    const topName = topRow.name;
    const topMentions = Math.round(totalMentionsOf(topRow));

    const items = rows.slice(0, 4).map((row, j) => ({
      ...prior(row),
      name: row.name,
      slug: row.slug,
      rank: row.rank,
      affinity: byService.map((s) => s[j]),
      mentions: Math.round(totalMentionsOf(row)),
      topName,
      topMentions,
    }));

    // 순위 순서를 숨기되 서버와 브라우저에 같은 순서로 제공한다.
    return items.map((_, j) => items[(3 * j + i + 1) % 4]);
  });

  return {
    week,
    models: services.map((s) => s.name),
    choices,
    questionCount,
  };
}
