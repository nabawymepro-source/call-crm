import Link from "next/link";
import { CircleCheck, History, PhoneCall, Plus, UserCheck } from "lucide-react";
import { requireUser } from "@/server/session";
import { searchBeforeCall, type ManagerSearchResult, type StaffSearchResult } from "@/server/data/search";
import { getFormatters, getT, type Formatters } from "@/i18n/server";
import { format, type Dictionary } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonStyles, panelStyles } from "@/components/ui/styles";
import { SearchBox } from "./SearchBox";

const MAX_QUERY_LENGTH = 100;

function CalledStatus({ result, t, fmt }: { result: StaffSearchResult; t: Dictionary["search"]; fmt: Formatters }) {
  if (!result.called) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-good-soft px-2 py-0.5 text-xs font-medium text-good-ink">
        <CircleCheck className="size-3.5" aria-hidden />
        {t.notCalled}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1.5 rounded-md bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn-ink">
        <History className="size-3.5" aria-hidden />
        {t.called}
      </span>
      {result.lastCalledAt && (
        <span className="text-xs text-ink-soft">{format(t.lastCalled, { date: fmt.date(result.lastCalledAt) })}</span>
      )}
      {result.calledByMe && (
        <span className="inline-flex items-center gap-1 text-xs text-brand">
          <UserCheck className="size-3.5" aria-hidden />
          {t.calledByYou}
        </span>
      )}
    </span>
  );
}

function ManagerDetails({
  result,
  t,
  results,
  fmt,
}: {
  result: ManagerSearchResult;
  t: Dictionary["search"];
  results: Dictionary["results"];
  fmt: Formatters;
}) {
  if (!result.lastCall) return null;
  return (
    <div className="mt-2 flex flex-col gap-1 text-sm">
      <p className="flex flex-wrap items-center gap-2 text-ink-soft">
        <ResultBadge result={result.lastCall.result} label={results[result.lastCall.result]} />
        <span>{format(t.calls, { count: fmt.number(result.callCount) })}</span>
        <span>·</span>
        <span>{format(t.callers, { names: fmt.list(result.callers) })}</span>
      </p>
      <p className="line-clamp-2 text-ink">{result.lastCall.notes}</p>
    </div>
  );
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim().slice(0, MAX_QUERY_LENGTH);
  const [t, fmt, data] = await Promise.all([
    getT(),
    getFormatters(user.viewer.timeZone),
    query ? searchBeforeCall(user.viewer, query) : null,
  ]);

  const results = data?.results ?? [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader title={t.search.title} subtitle={t.search.subtitle} />
      <SearchBox initial={query} placeholder={t.search.placeholder} searchingLabel={t.search.searching} />

      {!query && <p className="text-sm text-ink-faint">{t.search.hint}</p>}

      {query && results.length === 0 && (
        <section className={panelStyles}>
          <EmptyState
            message={format(t.search.notFound, { query })}
            action={
              <Link href={`/calls/new?name=${encodeURIComponent(query)}`} className={buttonStyles.primary}>
                <Plus className="size-4" aria-hidden />
                {t.search.addAndLog}
              </Link>
            }
          />
        </section>
      )}

      {results.length > 0 && (
        <ul className={`${panelStyles} divide-y divide-line`}>
          {results.map((result) => {
            const canOpen = data?.kind === "manager" || result.calledByMe;
            return (
              <li key={result.id} className="flex items-start gap-3 px-4 py-4">
                <div className="min-w-0 flex-1">
                  {canOpen ? (
                    <Link href={`/companies/${result.id}`} className="font-semibold hover:text-brand">
                      {result.name}
                    </Link>
                  ) : (
                    <p className="font-semibold">{result.name}</p>
                  )}
                  {data?.kind === "manager" && (result as ManagerSearchResult).phone && (
                    <p className="text-xs text-ink-faint" dir="ltr">
                      <span className="block text-start">{(result as ManagerSearchResult).phone}</span>
                    </p>
                  )}
                  <div className="mt-1.5">
                    <CalledStatus result={result} t={t.search} fmt={fmt} />
                  </div>
                  {data?.kind === "manager" && (
                    <ManagerDetails result={result as ManagerSearchResult} t={t.search} results={t.results} fmt={fmt} />
                  )}
                </div>
                <Link href={`/calls/new?companyId=${result.id}`} className={`${buttonStyles.secondary} shrink-0`}>
                  <PhoneCall className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{t.search.logCall}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
