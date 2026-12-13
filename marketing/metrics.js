// Meta may include the current, unfinished daily period in its response.
export function latestCompletedDay(series, fetchedAt) {
 const cutoff=Date.parse(fetchedAt);
 return (series||[]).filter(row=>Number.isFinite(Date.parse(row.at))&&Date.parse(row.at)<=cutoff)
  .sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).at(-1);
}
