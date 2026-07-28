export type Meeting = {
  id: string;
  title: string;
  date: string;
  status: "Запланирована" | "Идет сейчас" | "Завершена" | "Перенесена";
};

export async function getMeetings(): Promise<Meeting[]> {
  return [
    {
      id: "mtg-101",
      title: "Первичная консультация",
      date: "2026-07-29T10:00:00+06:00",
      status: "Запланирована",
    },
    {
      id: "mtg-102",
      title: "Разбор документов",
      date: "2026-07-30T15:30:00+06:00",
      status: "Запланирована",
    },
    {
      id: "mtg-103",
      title: "Уточнение по договору",
      date: "2026-07-28T17:00:00+06:00",
      status: "Идет сейчас",
    },
    {
      id: "mtg-104",
      title: "Финальная встреча",
      date: "2026-08-02T12:00:00+06:00",
      status: "Перенесена",
    },
  ];
}
