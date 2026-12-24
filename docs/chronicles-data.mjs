// Compact, read-only directory shared by homepage, reader and lazy search.
// Cache only successful results; a failed request is retriable in this tab.
async function fetchPage(name) {
  const response = await fetch("./data/" + name);
  if (!response.ok) throw new Error("Chronicles content unavailable");
  const data = await response.json();
  if (!Array.isArray(data.articles))
    throw new Error("Invalid Chronicles index");
  return data;
}
let directoryPromise, completePromise;
export async function loadChroniclesIndex({ latestOnly = false } = {}) {
  if (!directoryPromise)
    directoryPromise = fetchPage("chronicles-index.json").catch((error) => {
      directoryPromise = undefined;
      throw error;
    });
  const index = await directoryPromise;
  if (latestOnly || !index.more_pages?.length) return index;
  // Compiler limits each page to the compact directory budget. Whitelist
  // compiler-owned filenames: metadata never controls arbitrary requests.
  if (!completePromise)
    completePromise = Promise.all(
      index.more_pages.map((name) => {
        if (
          typeof name !== "string" ||
          !/^chronicles-index-v2-p(?:[2-9]|[1-9][0-9]+)\.json$/.test(name)
        )
          throw new Error("Invalid Chronicles directory page");
        return fetchPage(name);
      }),
    )
      .then((pages) => ({
        ...index,
        articles: [...index.articles, ...pages.flatMap((p) => p.articles)],
      }))
      .catch((error) => {
        completePromise = undefined;
        throw error;
      });
  return completePromise;
}
