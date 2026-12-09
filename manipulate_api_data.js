const BASE_URL = "https://matthew-dean-brown.github.io/lifechoices_api";

let cachedDb = null;

async function tryFetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const text = await res.text();
    return JSON.parse(text); // Returns null if the response is HTML instead of JSON
  } catch {
    return null;
  }
}

async function fetchEndpoint(path) {
  const [cleanPath, queryString] = path.split("?");
  const params = new URLSearchParams(queryString);

  // 1. Try direct endpoint URLs (/books, /books.json, /books/index.json)
  const directCandidates = [
    `${BASE_URL}${cleanPath}`,
    `${BASE_URL}${cleanPath}.json`,
    `${BASE_URL}${cleanPath}/index.json`,
  ];

  for (const url of directCandidates) {
    const data = await tryFetchJson(url);
    if (data) {
      if (Array.isArray(data) && params.has("memberId")) {
        return data.filter((item) => item.memberId === Number(params.get("memberId")));
      }
      return data;
    }
  }

  // 2. Fallback: load the combined JSON file from common GitHub Pages filenames
  if (!cachedDb) {
    const rootCandidates = [
      `${BASE_URL}/`,
      `${BASE_URL}/index.json`,
      `${BASE_URL}/data.json`,
      `${BASE_URL}/db.json`,
      `${BASE_URL}/library.json`,
      `${BASE_URL}/api.json`,
    ];

    for (const url of rootCandidates) {
      const data = await tryFetchJson(url);
      if (data && data.books) {
        cachedDb = data;
        break;
      }
    }
  }

  if (!cachedDb) {
    throw new Error(
      `Could not find JSON data at ${BASE_URL}. Open that link in your browser to check the exact JSON file path.`
    );
  }

  const [, resource, id] = cleanPath.split("/");
  let result = cachedDb[resource];

  if (id) {
    result = result.find((item) => item.id === Number(id));
  } else if (Array.isArray(result) && params.has("memberId")) {
    result = result.filter((item) => item.memberId === Number(params.get("memberId")));
  }

  return result;
}

async function runLibraryTasks() {
  try {
    // 1. Fetch all books and use filter() to keep only the Fantasy books
    const books = await fetchEndpoint("/books");
    const fantasyBooks = books.filter((book) => book.genre === "Fantasy");
    console.log("1. Fantasy Books:", fantasyBooks);

    // 2. Use sort() to order the books by rating, highest first
    const sortedByRating = [...books].sort((a, b) => b.rating - a.rating);
    console.log("2. Books Sorted by Rating (Highest First):", sortedByRating);

    // 3. Use find() to get the first book published before 1950
    const pre1950Book = books.find((book) => book.year < 1950);
    console.log("3. First Book Published Before 1950:", pre1950Book);

    // 4. Use reduce() to work out the average number of pages, rounded to one decimal place
    const totalPages = books.reduce((sum, book) => sum + book.pages, 0);
    const averagePages = Number((totalPages / books.length).toFixed(1));
    console.log("4. Average Number of Pages:", averagePages);

    // 5. Fetch the authors and add an authorName property to each book using its authorId
    const authors = await fetchEndpoint("/authors");
    const booksWithAuthors = books.map((book) => {
      const author = authors.find((a) => a.id === book.authorId);
      return {
        ...book,
        authorName: author ? author.name : "Unknown Author",
      };
    });
    console.log("5. Books with authorName:", booksWithAuthors);

    // 6. Fetch a single author by id (/authors/6) and use filter() on the books to list the titles they wrote
    const singleAuthor = await fetchEndpoint("/authors/6");
    const authorBookTitles = books
      .filter((book) => book.authorId === singleAuthor.id)
      .map((book) => book.title);
    console.log(`6. Books written by ${singleAuthor.name}:`, authorBookTitles);

    // 7. Fetch the loans for one member using a query string (/loans?memberId=1) and log how many books they have borrowed
    const memberLoans = await fetchEndpoint("/loans?memberId=1");
    console.log(`7. Member 1 has borrowed ${memberLoans.length} books.`);
  } catch (error) {
    console.error("Error fetching or processing library data:", error);
  }
}

runLibraryTasks();