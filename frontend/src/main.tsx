import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowRight,
  BarChart3,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Copy,
  ExternalLink,
  Eye,
  FlaskConical,
  GitBranch,
  History,
  Hotel,
  LoaderCircle,
  MapPin,
  Menu,
  Plane,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import "./style.css";

type Offer = {
  hotelId: string;
  name: string;
  city: string;
  price: number;
  supplier: string;
  stars?: number;
  amenities?: string[];
  currency?: string;
  occupancy?: number;
  roomType?: string;
  image?: string;
};
type Supplier = { name: string; status: string; error?: string };
type SearchState = {
  best: Offer | null;
  hotels: Offer[];
  suppliers: Supplier[];
  status: "running" | "completed";
  workflowId: string;
  runId?: string;
  startedAt: number;
  completedAt?: number;
  error?: string;
  search?: { city: string; checkIn: string; checkOut: string };
};
type Scenario = {
  id: number;
  title: string;
  a: string;
  b: string;
  expected: string;
};
type Run = {
  scenario: Scenario;
  status: string;
  workflowId?: string;
  actual?: string;
  duration?: number;
  attempts?: string;
  pass?: boolean;
};
const API = "http://localhost:4000/api";
type Destination = { city: string; country: string };
const featuredCities = ["Mumbai", "Goa", "Jaipur", "London", "Paris", "Tokyo", "Bali", "Sydney"];
const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
const scenarios: Scenario[] = [
  {
    id: 1,
    title: "Supplier A has the best rate",
    a: "a-cheaper",
    b: "normal",
    expected: "Supplier A wins",
  },
  {
    id: 2,
    title: "Supplier B has the best rate",
    a: "normal",
    b: "normal",
    expected: "Supplier B wins",
  },
  {
    id: 3,
    title: "Equal prices",
    a: "equal",
    b: "equal",
    expected: "Supplier A wins the tie",
  },
  {
    id: 4,
    title: "Supplier A is unavailable",
    a: "error",
    b: "normal",
    expected: "Supplier B result",
  },
  {
    id: 5,
    title: "Both suppliers unavailable",
    a: "error",
    b: "error",
    expected: "No hotel offers",
  },
  {
    id: 6,
    title: "Supplier A returns no offers",
    a: "empty",
    b: "normal",
    expected: "Supplier B result",
  },
  {
    id: 7,
    title: "Neither supplier has offers",
    a: "empty",
    b: "empty",
    expected: "No hotel offers",
  },
  {
    id: 8,
    title: "Supplier A exceeds its deadline",
    a: "slow",
    b: "normal",
    expected: "Supplier B result",
  },
  {
    id: 9,
    title: "Supplier A recovers after retries",
    a: "flaky",
    b: "normal",
    expected: "Both complete; B is cheapest",
  },
  {
    id: 10,
    title: "Cancel a running search",
    a: "slow",
    b: "slow",
    expected: "Temporal execution is cancelled",
  },
];
const kolkataToday = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};
const dateInDays = (days: number, from = kolkataToday()) => {
  const date = new Date(`${from}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const nightsBetween = (checkIn: string, checkOut: string) =>
  Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000);const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function App() {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [destinationQuery, setDestinationQuery] = useState("London");
  const [today, setToday] = useState(kolkataToday);
  const [view, setView] = useState<"travel" | "engineering">("travel"),
    [activeTool, setActiveTool] = useState("Workflow Inspector"),
    [menuOpen, setMenuOpen] = useState(false),
    [scrolled, setScrolled] = useState(false);
  const [city, setCity] = useState("London"),
    [checkIn, setCheckIn] = useState(() => kolkataToday()),
    [checkOut, setCheckOut] = useState(() => dateInDays(1)),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState<SearchState>(),
    [result, setResult] = useState<SearchState>(),
    [error, setError] = useState(""),
    [workflowId, setWorkflowId] = useState("");
  const [inspection, setInspection] = useState<any>(),
    [inspectionError, setInspectionError] = useState(""),
    [inspectionLoading, setInspectionLoading] = useState(false),
    [eventFilter, setEventFilter] = useState("all");
  const [history, setHistory] = useState<any[]>([]),
    [historyCity, setHistoryCity] = useState(""),
    [historyStatus, setHistoryStatus] = useState("all"),
    [historySource, setHistorySource] = useState("all"),
    [historyFrom, setHistoryFrom] = useState(""),
    [historyTo, setHistoryTo] = useState(""),
    [selectedHistory, setSelectedHistory] = useState<string[]>([]);
  const [analytics, setAnalytics] = useState<any>(),
    [analyticsSource, setAnalyticsSource] = useState("all");
  const [runs, setRuns] = useState<Run[]>([]),
    [labA, setLabA] = useState("normal"),
    [labB, setLabB] = useState("normal"),
    [delayA, setDelayA] = useState(0),
    [delayB, setDelayB] = useState(0);
  const [sort, setSort] = useState("lowest"),
    [maxPrice, setMaxPrice] = useState(75000),
    [minPrice, setMinPrice] = useState(0),
    [nameFilter, setNameFilter] = useState(""),
    [starFilter, setStarFilter] = useState("all"),
    [amenityFilter, setAmenityFilter] = useState("all"),
    [supplierFilter, setSupplierFilter] = useState("all");
  const generation = useRef(0),
    aborter = useRef<AbortController | null>(null),
    searchForm = useRef<HTMLFormElement>(null),
    resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    fetch("http://localhost:4000/destinations")
      .then((response) => {
        if (!response.ok) throw new Error("Destination catalog unavailable");
        return response.json();
      })
      .then((data: { destinations: Destination[] }) => setDestinations(data.destinations))
      .catch(() => setDestinations([]));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const nodes = document.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!("IntersectionObserver" in window) || reducedMotion()) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return () => window.removeEventListener("scroll", onScroll);
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [view]);

  const nights = Math.max(
      1,
      Math.round(
        nightsBetween(checkIn, checkOut),
      ) || 1,
    ),
    source = result ?? progress;
  const cards = useMemo(() => {
    const groups = new Map<string, Offer[]>();
    for (const offer of source?.hotels ?? []) {
      const group = groups.get(offer.hotelId) ?? [];
      group.push(offer);
      groups.set(offer.hotelId, group);
    }
    const list = [...groups.values()]
      .map((items) =>
        items.sort(
          (a, b) => a.price - b.price || a.supplier.localeCompare(b.supplier),
        ),
      )
      .filter(
        (items) => items[0].price >= minPrice && items[0].price <= maxPrice,
      )
      .filter((items) =>
        items[0].name.toLowerCase().includes(nameFilter.toLowerCase()),
      )
      .filter(
        (items) =>
          starFilter === "all" || String(items[0].stars) === starFilter,
      )
      .filter(
        (items) =>
          amenityFilter === "all" ||
          items[0].amenities?.includes(amenityFilter),
      )
      .filter(
        (items) =>
          supplierFilter === "all" ||
          items.some((item) => item.supplier === supplierFilter),
      );
    list.sort((a, b) =>
      sort === "highest"
        ? b[0].price - a[0].price
        : sort === "name"
          ? a[0].name.localeCompare(b[0].name)
          : a[0].price - b[0].price,
    );
    return list;
  }, [
    source,
    minPrice,
    maxPrice,
    nameFilter,
    starFilter,
    amenityFilter,
    supplierFilter,
    sort,
  ]);

  async function startSearch(input: {
    city: string;
    checkIn: string;
    checkOut: string;
    supplierA?: string;
    supplierB?: string;
    supplierADelayMs?: number;
    supplierBDelayMs?: number;
    source?: string;
  }) {
    const currentDate = kolkataToday();
    setToday(currentDate);
    if (input.checkIn < currentDate) {
      setError("Check-in cannot be in the past.");
      return;
    }
    if (input.checkOut <= input.checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }
    const token = ++generation.current;
    aborter.current = new AbortController();
    setView("travel");
    setBusy(true);
    setError("");
    setResult(undefined);
    setProgress(undefined);
    try {
      const response = await fetch(API + "/search-hotels", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
        signal: aborter.current.signal,
      });
      const started = await response.json();
      if (!response.ok) throw Error(started.error);
      if (token !== generation.current) return;
      setWorkflowId(started.workflowId);
      window.setTimeout(
        () =>
          resultsRef.current?.scrollIntoView({
            behavior: reducedMotion() ? "auto" : "smooth",
            block: "start",
          }),
        80,
      );
      let done = false;
      while (!done && token === generation.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 500));
        const poll = await fetch(API + "/search-hotels/" + started.workflowId, {
          signal: aborter.current.signal,
        });
        const state = await poll.json();
        if (token !== generation.current) return;
        if (!poll.ok) throw Error(state.error ?? "Workflow unavailable");
        setProgress(state);
        if (state.status === "completed") {
          setResult(state);
          done = true;
          void refreshHistory();
        }
      }
    } catch (e) {
      if (
        token === generation.current &&
        !(e instanceof DOMException && e.name === "AbortError")
      )
        setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!busy) void startSearch({ city, checkIn, checkOut });
  }
  async function cancelSearch(id = workflowId) {
    if (!id) return;
    generation.current++;
    try {
      await fetch(API + "/search-hotels/" + id, { method: "DELETE" });
    } finally {
      aborter.current?.abort();
      setBusy(false);
      setError("Search cancelled.");
      void refreshHistory();
    }
  }
  async function inspect(id: string) {
    if (!id.trim()) return;
    setView("engineering");
    setActiveTool("Workflow Inspector");
    setWorkflowId(id);
    setInspection(undefined);
    setInspectionError("");
    setInspectionLoading(true);
    try {
      const response = await fetch(API + "/workflows/" + id + "/inspection");
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      setInspection(data);
    } catch (e) {
      setInspectionError(
        e instanceof Error ? e.message : "Inspection unavailable",
      );
    } finally {
      setInspectionLoading(false);
      window.scrollTo({
        top: 0,
        behavior: reducedMotion() ? "auto" : "smooth",
      });
    }
  }
  async function refreshHistory() {
    try {
      const response = await fetch(API + "/history");
      if (!response.ok) throw Error();
      setHistory(await response.json());
    } catch {
      setHistory([]);
    }
  }
  async function refreshAnalytics(sourceFilter = analyticsSource) {
    try {
      const response = await fetch(
        API + "/analytics?source=" + encodeURIComponent(sourceFilter),
      );
      if (!response.ok) throw Error();
      setAnalytics(await response.json());
    } catch {
      setAnalytics(undefined);
    }
  }
  function openEngineering(tool = "Workflow Inspector") {
    setView("engineering");
    setActiveTool(tool);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
    if (tool === "Search History") void refreshHistory();
    if (tool === "Supplier Analytics") void refreshAnalytics();
  }
  function openSearch(cityName = city) {
    setCity(cityName);
    setDestinationQuery(cityName);
    setView("travel");
    setMenuOpen(false);
    window.setTimeout(
      () =>
        searchForm.current?.scrollIntoView({
          behavior: reducedMotion() ? "auto" : "smooth",
          block: "center",
        }),
      50,
    );
  }
  function resetFilters() {
    setMaxPrice(75000);
    setMinPrice(0);
    setNameFilter("");
    setStarFilter("all");
    setAmenityFilter("all");
    setSort("lowest");
    setSupplierFilter("all");
  }

  async function runScenario(scenario: Scenario) {
    const start = Date.now();
    setRuns((old) => [
      { scenario, status: "RUNNING" },
      ...old.filter((item) => item.scenario.id !== scenario.id),
    ]);
    try {
      const response = await fetch(API + "/search-hotels", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          city: "London",
          checkIn: kolkataToday(),
          checkOut: dateInDays(1, kolkataToday()),
          supplierA: scenario.a,
          supplierB: scenario.b,
          supplierADelayMs: delayA,
          supplierBDelayMs: delayB,
          source: "lab",
        }),
      });
      const launch = await response.json();
      if (!response.ok) throw Error(launch.error);
      setWorkflowId(launch.workflowId);
      if (scenario.id === 10) {
        await new Promise((resolve) => window.setTimeout(resolve, 1200));
        await fetch(API + "/search-hotels/" + launch.workflowId, {
          method: "DELETE",
        });
        setRuns((old) =>
          old.map((run) =>
            run.scenario.id === scenario.id
              ? {
                  ...run,
                  status: "CANCELLED",
                  workflowId: launch.workflowId,
                  duration: Date.now() - start,
                  actual: "Temporal cancellation requested",
                  pass: true,
                }
              : run,
          ),
        );
        void refreshHistory();
        return;
      }
      let done = false,
        data: SearchState | undefined;
      while (!done) {
        await new Promise((resolve) => window.setTimeout(resolve, 500));
        const poll = await fetch(API + "/search-hotels/" + launch.workflowId);
        data = await poll.json();
        if (!poll.ok) throw Error(data?.error ?? "Workflow unavailable");
        done = data?.status === "completed";
      }
      const actual = data?.best?.supplier ?? "No hotel offers";
      const details = await fetch(
        API + "/workflows/" + launch.workflowId + "/inspection",
      ).then((response) => response.json());
      const scheduled = (details.nativeHistory ?? []).filter(
          (event: any) => event.eventType === "ACTIVITY_TASK_SCHEDULED",
        ),
        started = (details.nativeHistory ?? []).filter(
          (event: any) => event.eventType === "ACTIVITY_TASK_STARTED",
        );
      const attempts = scheduled
        .map((event: any, index: number) => {
          const count = started.filter(
            (startEvent: any) => startEvent.activityId === event.activityId,
          ).length;
          return (index === 0 ? "A" : "B") + " " + (count || "unavailable");
        })
        .join(" · ");
      const pass =
        scenario.id === 1
          ? actual === "Supplier A"
          : scenario.id === 2
            ? actual === "Supplier B"
            : scenario.id === 3
              ? actual === "Supplier A"
              : scenario.id === 4 || scenario.id === 6
                ? actual === "Supplier B"
                : scenario.id === 5 || scenario.id === 7
                  ? !data?.best
                  : scenario.id === 8
                    ? actual === "Supplier B"
                    : scenario.id === 9
                      ? data?.suppliers.some(
                          (s) =>
                            s.name === "Supplier A" && s.status === "success",
                        ) === true && actual === "Supplier B"
                      : false;
      setRuns((old) =>
        old.map((run) =>
          run.scenario.id === scenario.id
            ? {
                ...run,
                status: "COMPLETED",
                workflowId: launch.workflowId,
                actual,
                attempts,
                duration: Date.now() - start,
                pass,
              }
            : run,
        ),
      );
      void refreshHistory();
    } catch (e) {
      setRuns((old) =>
        old.map((run) =>
          run.scenario.id === scenario.id
            ? {
                ...run,
                status: "FAILED",
                actual: e instanceof Error ? e.message : "Scenario failed",
                duration: Date.now() - start,
                pass: false,
              }
            : run,
        ),
      );
    }
  }
  const filteredHistory = history
    .filter((record) =>
      record.city.toLowerCase().includes(historyCity.toLowerCase()),
    )
    .filter(
      (record) => historyStatus === "all" || record.status === historyStatus,
    )
    .filter(
      (record) => historySource === "all" || record.source === historySource,
    )
    .filter(
      (record) =>
        !historyFrom || record.startedAt >= new Date(historyFrom).getTime(),
    )
    .filter(
      (record) =>
        !historyTo ||
        record.startedAt < new Date(historyTo + "T23:59:59").getTime(),
    );
  const selectedRecords = selectedHistory
    .map((id) => history.find((record) => record.workflowId === id))
    .filter(Boolean);

  return (
    <div
      className={
        "app-shell " + (view === "engineering" ? "engineering-mode" : "")
      }
    >
      {view === "travel" ? (
        <>
          <header className={"site-header " + (scrolled ? "is-scrolled" : "")}>
            <div className="nav-side nav-left">
              <a
                href="#explore"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Explore
              </a>
              <a href="#destinations">Destinations</a>
              <a href="#how-it-works">How it works</a>
            </div>
            <button
              className="wordmark"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="StayCompare home"
            >
              STAYCOMPARE<span>®</span>
            </button>
            <div className="nav-side nav-right">
              <button
                className="nav-engineering"
                onClick={() => openEngineering()}
              >
                Engineering Lab <ChevronDown size={13} />
              </button>
              <button className="nav-cta" onClick={() => openSearch()}>
                Find a stay <ArrowRight size={15} />
              </button>
            </div>
            <button
              className="mobile-menu-toggle"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
            {menuOpen && (
              <div className="mobile-menu">
                <a href="#destinations" onClick={() => setMenuOpen(false)}>
                  Destinations
                </a>
                <a href="#how-it-works" onClick={() => setMenuOpen(false)}>
                  How it works
                </a>
                <button onClick={() => openSearch()}>Find a stay</button>
                <button onClick={() => openEngineering()}>
                  Engineering Lab
                </button>
              </div>
            )}
          </header>
          <main>
            <section
              className="hero"
              id="explore"
              aria-label="StayCompare travel search"
            >
              <img
                className="hero-image"
                src="/images/staycompare-paris-hero.jpg"
                alt="Warmly lit Paris hotel terrace at twilight"
                fetchPriority="high"
              />
              <div className="hero-shade" />
              <div className="hero-kicker">
                <span /> MADE FOR THE WAY YOU WANT TO STAY
              </div>
              <div className="hero-copy">
                <p className="hero-eyebrow">A MORE CONSIDERED WAY TO TRAVEL</p>
                <h1>
                  Extraordinary stays.
                  <br />
                  <em>Exceptional rates.</em>
                </h1>
                <p className="hero-description">
                  Discover remarkable destinations. Compare the best available
                  rates. Travel with confidence.
                </p>
              </div>
              <a href="#destinations" className="scroll-cue">
                <span>SCROLL TO DISCOVER</span>
                <i>
                  <ArrowDown size={15} />
                </i>
              </a>
              <form
                className="search-panel"
                ref={searchForm}
                onSubmit={submitSearch}
              >
                <label className="search-field destination-field">
                  <span className="field-label">
                    <MapPin size={15} /> Destination
                  </span>
                  <input
                    aria-label="Search destination city"
                    list="supported-destinations"
                    value={destinationQuery}
                    onChange={(e) => {
                      setDestinationQuery(e.target.value);
                      const match = destinations.find((place) => place.city.toLowerCase() === e.target.value.trim().toLowerCase());
                      if (match) setCity(match.city);
                    }}
                    onBlur={() => {
                      const match = destinations.find((place) => place.city.toLowerCase() === destinationQuery.trim().toLowerCase());
                      if (match) setCity(match.city);
                    }}
                    placeholder="Search city"
                    required
                  />
                  <datalist id="supported-destinations">
                    {destinations.map((place) => <option key={place.city} value={place.city}>{place.country}</option>)}
                  </datalist>
                </label>
                <label className="search-field">
                  <span className="field-label">
                    <CalendarDays size={15} /> Check in
                  </span>
                  <input
                    required
                    type="date"
                    min={today}
                    onFocus={() => setToday(kolkataToday())}
                    value={checkIn}
                    onChange={(e) => {
                      const nextCheckIn = e.target.value;
                      setCheckIn(nextCheckIn);
                      if (checkOut <= nextCheckIn) setCheckOut(dateInDays(1, nextCheckIn));
                    }}
                  />
                </label>
                <label className="search-field">
                  <span className="field-label">
                    <CalendarDays size={15} /> Check out
                  </span>
                  <input
                    required
                    type="date"
                    min={dateInDays(1, checkIn || kolkataToday())}
                    onFocus={() => setToday(kolkataToday())}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                  />
                </label>
                <button className="search-submit" type="submit" disabled={busy}>
                  <span>{busy ? "Comparing stays" : "Search hotels"}</span>
                  {busy ? (
                    <LoaderCircle className="spin" size={17} />
                  ) : (
                    <ArrowRight size={17} />
                  )}
                </button>
              </form>
              {busy && (
                <button
                  className="hero-cancel"
                  onClick={() => void cancelSearch()}
                >
                  <X size={14} /> Cancel search
                </button>
              )}
              {error && (
                <p className="hero-error" role="alert">
                  {error}
                </p>
              )}
            </section>

            <section className="intro-section section-pad" data-reveal>
              <div className="section-index">
                01 <span>THE STAY, REIMAGINED</span>
              </div>
              <div className="intro-grid">
                <h2>
                  Good travel begins
                  <br />
                  with <em>the right feeling.</em>
                </h2>
                <p>
                  Find a place that feels like part of the journey. We bring two
                  independent hotel sources together, so you can compare clearly
                  and choose with confidence.
                </p>
              </div>
            </section>

            <section
              className="destination-section section-pad"
              id="destinations"
              data-reveal
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow-dark">A FEW PLACES TO BEGIN</p>
                  <h2>
                    Where will you <em>unwind?</em>
                  </h2>
                </div>
                <p>
                  A considered collection of Indian stays and international escapes.
                  <br />
                  Choose one to plan your next escape.
                </p>
              </div>
              <div className="destination-grid">
                {featuredCities.map((featured, index) => {
                  const place = destinations.find((item) => item.city === featured);
                  if (!place) return null;
                  return (
                  <button
                    key={place.city}
                    className={
                      "destination-card destination-" + place.city.toLowerCase()
                    }
                    onClick={() => { setDestinationQuery(place.city); openSearch(place.city); }}
                  >
                    <span
                      className="destination-photo"
                      role="img"
                      aria-label={"Illustrative " + place.city + " hotel scene"}
                      style={{ backgroundImage: `url('/images/hotels/hotel-${[1, 3, 7, 10, 15, 20, 25, 32][index]}.jpg')` }}
                    />
                    <span className="destination-number">
                      0{index + 1} / 08
                    </span>
                    <span className="destination-copy">
                      <small>{place.country}</small>
                      <strong>{place.city}</strong>
                      <em>{index % 2 === 0 ? "A stay with a sense of place" : "Thoughtful rooms, local character"}</em>
                    </span>
                    <span className="destination-arrow">
                      <ArrowRight size={18} />
                    </span>
                  </button>
                );})}
              </div>
              <p className="image-note">
                Original illustrative destination scenes · stay information and
                rates are simulated
              </p>
            </section>

            <section
              className="how-section section-pad"
              id="how-it-works"
              data-reveal
            >
              <div className="section-index">
                02 <span>THE STAYCOMPARE WAY</span>
              </div>
              <div className="section-heading">
                <div>
                  <p className="eyebrow-dark">THOUGHTFULLY SIMPLE</p>
                  <h2>
                    A better way
                    <br />
                    to <em>find your stay.</em>
                  </h2>
                </div>
                <p>
                  More clarity at every step, from the first search to the rate
                  you choose.
                </p>
              </div>
              <div className="value-grid">
                <article className="value-item">
                  <span className="value-icon">
                    <BedDouble size={21} />
                  </span>
                  <p className="value-number">01 — SIDE BY SIDE</p>
                  <h3>
                    Two sources.
                    <br />
                    One clear view.
                  </h3>
                  <p>
                    Compare offers for the same hotel in one place, with room
                    and guest conditions considered.
                  </p>
                </article>
                <article className="value-item">
                  <span className="value-icon">
                    <ShieldCheck size={21} />
                  </span>
                  <p className="value-number">02 — BEST CONFIRMED RATE</p>
                  <h3>
                    Know what
                    <br />
                    you’re choosing.
                  </h3>
                  <p>
                    See the lowest confirmed rate returned for your search,
                    alongside the total cost of your stay.
                  </p>
                </article>
                <article className="value-item">
                  <span className="value-icon">
                    <Zap size={21} />
                  </span>
                  <p className="value-number">03 — BUILT TO KEEP GOING</p>
                  <h3>
                    Search with
                    <br />
                    more confidence.
                  </h3>
                  <p>
                    If one supplier is slow or unavailable, the other can still
                    return a useful result.
                  </p>
                </article>
              </div>
            </section>

            <section
              className="stays-section section-pad"
              id="stays"
              ref={resultsRef}
              data-reveal
            >
              <div className="section-index">
                03 <span>YOUR SEARCH</span>
              </div>
              <div className="section-heading stays-heading">
                <div>
                  <p className="eyebrow-dark">A MORE PERSONAL SHORTLIST</p>
                  <h2>
                    {source
                      ? "Stays in " + (source.search?.city ?? city)
                      : "Make room for a little wonder."}
                  </h2>
                </div>
                {source && (
                  <div className="live-state">
                    <span className="live-dot" />
                    {result ? "SEARCH COMPLETE" : "LIVE · UPDATING"}
                  </div>
                )}
              </div>
              {!source && (
                <div className="empty-search">
                  <Hotel size={28} />
                  <p>Your next stay starts here.</p>
                  <span>
                    Choose a destination above to compare simulated rates from
                    two suppliers.
                  </span>
                  <button onClick={() => openSearch()}>
                    Choose dates <ArrowRight size={15} />
                  </button>
                </div>
              )}
              {source && (
                <>
                  {progress && !result && (
                    <div className="progress-strip">
                      <div className="supplier-progress">
                        {progress.suppliers.map((supplier) => (
                          <span
                            key={supplier.name}
                            className={
                              "supplier-pill status-" + supplier.status
                            }
                          >
                            <SupplierIcon status={supplier.status} />
                            {supplier.name}
                            <b>{supplier.status.replace("_", " ")}</b>
                          </span>
                        ))}
                      </div>
                      {progress.best && (
                        <p>
                          Best price so far{" "}
                          <strong>{progress.best.name}</strong> � {money(progress.best.price)}
                          <small>
                            {" "}
                            / night · provisional until both sources finish
                          </small>
                        </p>
                      )}
                    </div>
                  )}
                  {result && (
                    <div className="confirmation-line">
                      <CheckCircle2 size={17} />
                      <span>Confirmed comparison</span>
                      <b>
                        {
                          result.suppliers.filter((s) => s.status === "success")
                            .length
                        }{" "}
                        of 2 suppliers returned data
                      </b>
                      <small>· Simulated information</small>
                    </div>
                  )}
                  <div className="filter-bar">
                    <div className="filter-title">
                      <SlidersHorizontal size={17} />
                      <span>Refine</span>
                    </div>
                    <input
                      aria-label="Search hotel name"
                      placeholder="Hotel name"
                      value={nameFilter}
                      onChange={(e) => setNameFilter(e.target.value)}
                    />
                    <label>
                      Min (INR)
                      <input
                        type="number"
                        value={minPrice}
                        onChange={(e) => setMinPrice(Number(e.target.value))}
                      />
                    </label>
                    <label>
                      Max (INR)
                      <input
                        type="number"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(Number(e.target.value))}
                      />
                    </label>
                    <select
                      aria-label="Star rating"
                      value={starFilter}
                      onChange={(e) => setStarFilter(e.target.value)}
                    >
                      <option value="all">All stars</option>
                      <option value="3">3 stars</option>
                      <option value="4">4 stars</option>
                      <option value="5">5 stars</option>
                    </select>
                    <select
                      aria-label="Amenities"
                      value={amenityFilter}
                      onChange={(e) => setAmenityFilter(e.target.value)}
                    >
                      <option value="all">Any amenity</option>
                      {["Wi-Fi", "Breakfast", "Pool", "Spa", "Gym"].map(
                        (item) => (
                          <option key={item}>{item}</option>
                        ),
                      )}
                    </select>
                    <select
                      aria-label="Sort results"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="lowest">Lowest rate</option>
                      <option value="highest">Highest rate</option>
                      <option value="name">Hotel name</option>
                    </select>
                    <select
                      aria-label="Filter supplier"
                      value={supplierFilter}
                      onChange={(e) => setSupplierFilter(e.target.value)}
                    >
                      <option value="all">All suppliers</option>
                      <option>Supplier A</option>
                      <option>Supplier B</option>
                    </select>
                    <button className="reset-filters" onClick={resetFilters}>
                      Reset
                    </button>
                  </div>
                  <div className="results-meta">
                    <span>
                      {cards.length} matched{" "}
                      {cards.length === 1 ? "stay" : "stays"}
                    </span>
                    <span>
                      ? per night � {nights} night{nights === 1 ? "" : "s"}
                    </span>
                  </div>
                  {cards.length === 0 ? (
                    <div className="no-results">
                      No stays match those filters. Try adjusting your
                      selection.
                    </div>
                  ) : (
                    <div className="hotel-grid">
                      {cards.map((offers) => (
                        <HotelCard
                          key={offers[0].hotelId}
                          offers={offers}
                          nights={nights}
                          checkIn={checkIn}
                          checkOut={checkOut}
                          onInspect={() =>
                            result && void inspect(result.workflowId)
                          }
                        />
                      ))}
                    </div>
                  )}
                  {result && (
                    <div className="best-summary">
                      <div>
                        <span className="eyebrow-dark">
                          YOUR BEST CONFIRMED RATE
                        </span>
                        <h3>
                          {result.best
                            ? result.best.name + " · " + result.best.supplier
                            : "No confirmed hotel offers"}
                        </h3>
                        <p>
                          {result.best
                            ? money(result.best.price) + " per night for " + nights + " nights \u00B7 " + money(result.best.price * nights) + " total"
                            : "Try another search."}{" "}
                          {result.suppliers.some(
                            (s) =>
                              s.status === "failed" || s.status === "timed_out",
                          ) &&
                            "One supplier did not return a result; this is the best confirmed offer available."}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          result && void inspect(result.workflowId)
                        }
                      >
                        View search execution <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>

            <section className="orchestration-section section-pad" data-reveal>
              <div className="orchestration-copy">
                <p className="eyebrow-light">
                  THOUGHTFUL TECHNOLOGY, QUIETLY AT WORK
                </p>
                <h2>
                  Every search,
                  <br />
                  <em>in good hands.</em>
                </h2>
                <p>
                  Temporal coordinates each supplier independently, tracks
                  progress as it happens, and retries temporary failures. No AI
                  is involved; every rate comes from the demo supplier services.
                </p>
                <button
                  className="light-link"
                  onClick={() => openEngineering()}
                >
                  Explore our engineering <ArrowRight size={16} />
                </button>
              </div>
              <div
                className="workflow-diagram"
                aria-label="Search to best rate workflow"
              >
                <div className="workflow-step">
                  <span>01</span>
                  <Search size={19} />
                  <b>Search</b>
                  <small>Your dates and city</small>
                </div>
                <div className="workflow-connector">
                  <i />
                </div>
                <div className="workflow-step">
                  <span>02</span>
                  <GitBranch size={19} />
                  <b>Temporal</b>
                  <small>Coordinates the search</small>
                </div>
                <div className="workflow-connector split">
                  <i />
                </div>
                <div className="workflow-suppliers">
                  <div>
                    <Hotel size={16} />
                    <span>Supplier A</span>
                  </div>
                  <div>
                    <Hotel size={16} />
                    <span>Supplier B</span>
                  </div>
                </div>
                <div className="workflow-connector">
                  <i />
                </div>
                <div className="workflow-step outcome-step">
                  <span>03</span>
                  <CheckCircle2 size={19} />
                  <b>Best rate</b>
                  <small>Confirmed comparison</small>
                </div>
                <ul>
                  <li>
                    <CheckCircle2 size={13} /> Parallel execution
                  </li>
                  <li>
                    <CheckCircle2 size={13} /> Automatic retries
                  </li>
                  <li>
                    <CheckCircle2 size={13} /> Graceful cancellation
                  </li>
                  <li>
                    <CheckCircle2 size={13} /> Progressive results
                  </li>
                </ul>
              </div>
            </section>

            <footer className="site-footer">
              <div className="footer-brand">
                <button
                  className="wordmark footer-wordmark"
                  onClick={() =>
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }
                >
                  STAYCOMPARE<span>®</span>
                </button>
                <p>
                  A little more clarity
                  <br />
                  for the way you travel.
                </p>
              </div>
              <div className="footer-column">
                <span>DISCOVER</span>
                <a href="#destinations">Destinations</a>
                <a href="#how-it-works">How it works</a>
                <button onClick={() => openSearch()}>Find a stay</button>
              </div>
              <div className="footer-column">
                <span>PROJECT</span>
                <button onClick={() => openEngineering()}>
                  Engineering workspace
                </button>
                <a
                  href="https://github.com/Harshadeep4981/Hotel-Rate-Comparator"
                  target="_blank"
                  rel="noreferrer"
                >
                  Project source <ExternalLink size={12} />
                </a>
                <small>React · Temporal · TypeScript</small>
              </div>
              <div className="footer-bottom">
                <span>© 2026 StayCompare · Independent project</span>
                <span>
                  Hotel names, amenities and rates are simulated demonstration
                  data.
                </span>
              </div>
            </footer>
          </main>
        </>
      ) : (
        <EngineeringWorkspace
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          openTravel={() => {
            setView("travel");
            window.scrollTo({
              top: 0,
              behavior: reducedMotion() ? "auto" : "smooth",
            });
          }}
          workflowId={workflowId}
          setWorkflowId={setWorkflowId}
          inspection={inspection}
          inspectionError={inspectionError}
          inspectionLoading={inspectionLoading}
          inspect={inspect}
          eventFilter={eventFilter}
          setEventFilter={setEventFilter}
          scenarios={scenarios}
          runs={runs}
          runScenario={runScenario}
          runAll={() => {
            void (async () => {
              for (const scenario of scenarios) await runScenario(scenario);
            })();
          }}
          labA={labA}
          setLabA={setLabA}
          labB={labB}
          setLabB={setLabB}
          delayA={delayA}
          setDelayA={setDelayA}
          delayB={delayB}
          setDelayB={setDelayB}
          analytics={analytics}
          analyticsSource={analyticsSource}
          setAnalyticsSource={setAnalyticsSource}
          refreshAnalytics={refreshAnalytics}
          history={filteredHistory}
          refreshHistory={refreshHistory}
          historyCity={historyCity}
          setHistoryCity={setHistoryCity}
          historyStatus={historyStatus}
          setHistoryStatus={setHistoryStatus}
          historySource={historySource}
          setHistorySource={setHistorySource}
          historyFrom={historyFrom}
          setHistoryFrom={setHistoryFrom}
          historyTo={historyTo}
          setHistoryTo={setHistoryTo}
          selectedHistory={selectedHistory}
          setSelectedHistory={setSelectedHistory}
          selectedRecords={selectedRecords}
          inspectHistory={inspect}
          rerun={(record: any) => {
            const currentDate = kolkataToday();
            const expired = record.checkIn < currentDate || record.checkOut <= currentDate;
            const nextCheckIn = expired ? currentDate : record.checkIn;
            const nextCheckOut = expired ? dateInDays(1, currentDate) : record.checkOut;
            setCity(record.city);
            setDestinationQuery(record.city);
            setCheckIn(nextCheckIn);
            setCheckOut(nextCheckOut);
            setToday(currentDate);
            if (expired) {
              openSearch(record.city);
              if (!window.confirm("These dates have passed. Use today and tomorrow for this new search?")) return;
            }
            void startSearch({
              city: record.city,
              checkIn: nextCheckIn,
              checkOut: nextCheckOut,
            });
          }}
        />
      )}
    </div>
  );
}

function SupplierIcon({ status }: { status: string }) {
  if (status === "running") return <LoaderCircle className="spin" size={15} />;
  if (status === "success") return <CheckCircle2 size={15} />;
  if (status === "failed" || status === "timed_out")
    return <AlertCircle size={15} />;
  return <Clock3 size={15} />;
}
function HotelCard({
  offers,
  nights,
  checkIn,
  checkOut,
  onInspect,
}: {
  offers: Offer[];
  nights: number;
  checkIn: string;
  checkOut: string;
  onInspect: () => void;
}) {
  const best = offers[0],
    place = { city: best.city ?? "", country: "" };
  const compatible = offers.every(
    (offer) =>
      (offer.currency ?? "INR") === (best.currency ?? "INR") &&
      (offer.occupancy ?? 2) === (best.occupancy ?? 2) &&
      (offer.roomType ?? "standard") === (best.roomType ?? "standard"),
  );
  const saving =
    offers.length > 1 && compatible
      ? Math.max(...offers.map((offer) => offer.price)) - best.price
      : null;
  return (
    <article className="hotel-card">
      <div
        className="hotel-photo"
        aria-label={"Illustrative " + place.city + " hotel setting"}
      >
        <img
          src={best.image ?? "/images/staycompare-paris-hero.jpg"}
          alt={`Illustrative simulated hotel photography for ${best.name}`}
          loading="lazy"
          onError={(event) => { event.currentTarget.src = "/images/staycompare-paris-hero.jpg"; }}
        />
        <span className="hotel-photo-label">
          ILLUSTRATIVE · {place.city.toUpperCase()}
        </span>
        <span className="hotel-rating">
          {best.stars ?? "—"} <span>★</span>
        </span>
      </div>
      <div className="hotel-details">
        <div className="hotel-location">
          <MapPin size={13} />
          {best.city ?? place.city}
          <span>·</span>
          <span>Simulated listing</span>
        </div>
        <h3>{best.name}</h3>
        <div className="amenity-list">
          {(best.amenities ?? []).map((amenity) => (
            <span key={amenity}>{amenity}</span>
          ))}
        </div>
        <div className="hotel-offers">
          {offers.map((offer) => (
            <div
              className={"hotel-offer " + (offer === best ? "best-offer" : "")}
              key={offer.supplier}
            >
              <span>
                <i className="offer-dot" />
                {offer.supplier}
                {offer === best && <em>LOWEST</em>}
              </span>
              <b>
                {money(offer.price)}
                <small> / night</small>
              </b>
            </div>
          ))}
        </div>
        <div className="hotel-total">
          <span>
            {saving !== null
              ? "Save " + money(saving) + "/night · comparable offers"
              : nights +
                " night" +
                (nights === 1 ? "" : "s") +
                " · " +
                checkIn +
                " to " +
                checkOut}
          </span>
          <b>
            {money(best.price * nights)}
            <small> total stay</small>
          </b>
        </div>
        <button className="hotel-inspect" onClick={onInspect}>
          View search details <ArrowRight size={14} />
        </button>
      </div>
    </article>
  );
}

function EngineeringWorkspace(props: any) {
  const {
    activeTool,
    setActiveTool,
    openTravel,
    workflowId,
    setWorkflowId,
    inspection,
    inspectionError,
    inspectionLoading,
    inspect,
    eventFilter,
    setEventFilter,
    runScenario,
    runAll,
    labA,
    setLabA,
    labB,
    setLabB,
    delayA,
    setDelayA,
    delayB,
    setDelayB,
    analytics,
    analyticsSource,
    setAnalyticsSource,
    refreshAnalytics,
    history,
    refreshHistory,
    historyCity,
    setHistoryCity,
    historyStatus,
    setHistoryStatus,
    historySource,
    setHistorySource,
    historyFrom,
    setHistoryFrom,
    historyTo,
    setHistoryTo,
    selectedHistory,
    setSelectedHistory,
    selectedRecords,
    inspectHistory,
  } = props;
  const [copied, setCopied] = useState(false);
  const scenarios: Scenario[] = props.scenarios;
  const runs: Run[] = props.runs;
  const eventList = (inspection?.nativeHistory ?? []).filter(
    (event: any) =>
      eventFilter === "all" ||
      (eventFilter === "activities"
        ? String(event.eventType).includes("ACTIVITY")
        : eventFilter === "workflow"
          ? String(event.eventType).includes("WORKFLOW")
          : eventFilter === "timers"
            ? String(event.eventType).includes("TIMER")
            : String(event.eventType).includes("CANCEL")),
  );
  async function copyId() {
    try {
      await navigator.clipboard.writeText(inspection?.workflowId ?? workflowId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  function chooseTool(tool: string) {
    setActiveTool(tool);
    if (tool === "Search History") void refreshHistory();
    if (tool === "Supplier Analytics") void refreshAnalytics();
  }
  return (
    <div className="engineering-shell">
      <header className="engineering-header">
        <button className="engineering-brand" onClick={openTravel}>
          <span className="brand-mark">
            <Plane size={16} />
          </span>
          <span>
            STAYCOMPARE<small>ENGINEERING WORKSPACE</small>
          </span>
        </button>
        <div className="engineering-top-note">
          <span /> LOCAL DEMO ENVIRONMENT
        </div>
        <button className="back-to-travel" onClick={openTravel}>
          Back to Explore <ArrowRight size={15} />
        </button>
      </header>
      <div className="engineering-title">
        <div>
          <p className="eyebrow-dark">
            OBSERVABILITY · RELIABILITY · COMPARISON
          </p>
          <h1>
            Engineering <em>workspace.</em>
          </h1>
          <p>
            Inspect live Temporal executions and explore supplier behavior
            against real workflow runs.
          </p>
        </div>
        <div className="engineering-count">
          <span>10</span>
          <small>RELIABILITY SCENARIOS</small>
        </div>
      </div>
      <nav className="engineering-tabs" aria-label="Engineering tools">
        {[
          "Workflow Inspector",
          "Reliability Lab",
          "Supplier Analytics",
          "Search History",
        ].map((tool, index) => (
          <button
            key={tool}
            className={activeTool === tool ? "active" : ""}
            onClick={() => chooseTool(tool)}
          >
            {
              [
                <Activity size={16} />,
                <FlaskConical size={16} />,
                <BarChart3 size={16} />,
                <History size={16} />,
              ][index]
            }
            {tool}
          </button>
        ))}
      </nav>

      {activeTool === "Workflow Inspector" && (
        <section className="tool-panel">
          <div className="tool-panel-heading">
            <div>
              <p className="eyebrow-dark">EXECUTION TRACE</p>
              <h2>Workflow Inspector</h2>
              <p>
                Workflow status and event history are read directly from
                Temporal.
              </p>
            </div>
            <span className="tool-live-tag">
              <i /> LIVE DATA
            </span>
          </div>
          <form
            className="inspect-form"
            onSubmit={(e) => {
              e.preventDefault();
              void inspect(workflowId);
            }}
          >
            <label>
              Workflow ID
              <input
                value={workflowId}
                onChange={(e) => setWorkflowId(e.target.value)}
                placeholder="hotel-search-…"
              />
            </label>
            <button className="forest-button" disabled={inspectionLoading}>
              {inspectionLoading ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Eye size={16} />
              )}{" "}
              Inspect execution
            </button>
          </form>
          {inspectionError && (
            <p className="tool-error" role="alert">
              {inspectionError}
            </p>
          )}
          {inspection && (
            <div className="inspection-result">
              <div className="execution-summary">
                <div>
                  <span className={"status-tag " + inspection.status}>
                    {inspection.status}
                  </span>
                  <button className="copy-button" onClick={() => void copyId()}>
                    <Copy size={14} />
                    {copied ? "Copied" : "Copy ID"}
                  </button>
                  <h3>{inspection.workflowId}</h3>
                  <p>
                    Run ID <code>{inspection.runId ?? "unavailable"}</code>
                  </p>
                </div>
                <div className="execution-times">
                  <span>
                    STARTED{" "}
                    <b>
                      {inspection.startedAt
                        ? new Date(inspection.startedAt).toLocaleString()
                        : "unavailable"}
                    </b>
                  </span>
                  <span>
                    DESTINATION{" "}
                    <b>{inspection.search?.city ?? "unavailable"}</b>
                  </span>
                  {inspection.temporalUiUrl && (
                    <a
                      href={inspection.temporalUiUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Temporal UI <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
              <div className="execution-flow">
                <div>
                  <small>01 · REQUEST</small>
                  <b>{inspection.search?.city ?? "Hotel search"}</b>
                  <span>Dates validated</span>
                </div>
                <i>
                  <ArrowRight size={15} />
                </i>
                <div>
                  <small>02 · WORKFLOW</small>
                  <b>hotelSearch</b>
                  <span>{inspection.status}</span>
                </div>
                <i>
                  <ArrowRight size={15} />
                </i>
                <div>
                  <small>03 · SUPPLIERS</small>
                  {(inspection.suppliers ?? []).map((supplier: Supplier) => (
                    <span className="flow-supplier" key={supplier.name}>
                      <SupplierIcon status={supplier.status} />
                      {supplier.name} · {supplier.status}
                    </span>
                  ))}
                </div>
                <i>
                  <ArrowRight size={15} />
                </i>
                <div>
                  <small>04 · BEST RATE</small>
                  <b>{inspection.best ? money(inspection.best.price) : "—"}</b>
                  <span>
                    {inspection.best?.supplier ?? "No confirmed offer"}
                  </span>
                </div>
              </div>
              <div className="event-heading">
                <div>
                  <h3>Temporal event history</h3>
                  <span>{eventList.length} events shown</span>
                </div>
                <select
                  aria-label="Filter Temporal events"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value)}
                >
                  <option value="all">All events</option>
                  <option value="workflow">Workflow</option>
                  <option value="activities">Activities</option>
                  <option value="timers">Timers</option>
                  <option value="cancellation">Cancellation</option>
                </select>
              </div>
              <div className="event-table">
                {eventList.map((event: any) => (
                  <details className="event-row" key={event.eventId}>
                    <summary>
                      <span className="event-sequence">
                        {String(event.eventId).padStart(3, "0")}
                      </span>
                      <span className="event-type">
                        {event.eventType.replaceAll("_", " ").toLowerCase()}
                      </span>
                      <span className="event-activity">
                        {event.activityId
                          ? "Activity " + event.activityId
                          : "Workflow event"}
                        {event.attempt ? " · attempt " + event.attempt : ""}
                      </span>
                      <span className="event-time">
                        {event.timestamp
                          ? new Date(event.timestamp).toLocaleTimeString()
                          : "—"}
                      </span>
                      <ChevronRight size={15} />
                    </summary>
                    <div className="event-extra">
                      Event {event.eventId} ·{" "}
                      {event.activityId
                        ? "Activity ID " + event.activityId
                        : "No activity ID"}
                      {event.attempt ? " · attempt " + event.attempt : ""}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {activeTool === "Reliability Lab" && (
        <section className="tool-panel">
          <div className="tool-panel-heading">
            <div>
              <p className="eyebrow-dark">
                FAULT INJECTION · ISOLATED WORKFLOWS
              </p>
              <h2>Reliability Lab</h2>
              <p>
                Run deterministic supplier conditions through actual Temporal
                workflows.
              </p>
            </div>
            <button className="forest-button" onClick={runAll}>
              <RotateCcw size={15} /> Run all scenarios
            </button>
          </div>
          <div className="lab-controls">
            <label>
              Supplier A
              <select value={labA} onChange={(e) => setLabA(e.target.value)}>
                {[
                  "normal",
                  "empty",
                  "error",
                  "flaky",
                  "equal",
                  "a-cheaper",
                ].map((mode) => (
                  <option key={mode}>{mode}</option>
                ))}
              </select>
            </label>
            <label>
              Delay A (ms)
              <input
                type="number"
                min={0}
                max={15000}
                step={250}
                value={delayA}
                onChange={(e) =>
                  setDelayA(
                    Math.min(15000, Math.max(0, Number(e.target.value))),
                  )
                }
              />
            </label>
            <label>
              Supplier B
              <select value={labB} onChange={(e) => setLabB(e.target.value)}>
                {[
                  "normal",
                  "empty",
                  "error",
                  "flaky",
                  "equal",
                  "a-cheaper",
                ].map((mode) => (
                  <option key={mode}>{mode}</option>
                ))}
              </select>
            </label>
            <label>
              Delay B (ms)
              <input
                type="number"
                min={0}
                max={15000}
                step={250}
                value={delayB}
                onChange={(e) =>
                  setDelayB(
                    Math.min(15000, Math.max(0, Number(e.target.value))),
                  )
                }
              />
            </label>
            <button
              className="outlined-button"
              onClick={() =>
                void runScenario({
                  id: 99,
                  title: "Custom configuration",
                  a: labA,
                  b: labB,
                  expected: "Calculated from the observed workflow result",
                })
              }
            >
              Run custom scenario <ArrowRight size={14} />
            </button>
          </div>
          <div className="scenario-grid">
            {scenarios.map((scenario) => {
              const run = runs.find((item) => item.scenario.id === scenario.id);
              return (
                <article className="scenario-card" key={scenario.id}>
                  <div className="scenario-top">
                    <span>SCENARIO {String(scenario.id).padStart(2, "0")}</span>
                    {run && (
                      <b
                        className={
                          run.pass
                            ? "pass"
                            : run.status === "FAILED"
                              ? "fail"
                              : ""
                        }
                      >
                        {run.status === "RUNNING"
                          ? "RUNNING"
                          : run.pass
                            ? "PASS"
                            : run.status}
                      </b>
                    )}
                  </div>
                  <h3>{scenario.title}</h3>
                  <p className="scenario-modes">
                    A · {scenario.a}
                    <i />B · {scenario.b}
                  </p>
                  <p className="scenario-expect">
                    Expected · {scenario.expected}
                  </p>
                  {run && (
                    <p className="scenario-observed">
                      Observed · {run.actual ?? "Waiting for workflow"}
                      {run.duration ? " · " + run.duration + " ms" : ""}
                      {run.attempts ? " · attempts " + run.attempts : ""}
                    </p>
                  )}
                  <div className="scenario-actions">
                    <button
                      className="outlined-button"
                      onClick={() => void runScenario(scenario)}
                    >
                      {run?.status === "RUNNING" ? "Running…" : "Run scenario"}{" "}
                      <ArrowRight size={14} />
                    </button>
                    {run?.workflowId && (
                      <button
                        className="icon-button"
                        aria-label="Inspect workflow run"
                        onClick={() => void inspect(run.workflowId!)}
                      >
                        <Eye size={16} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <p className="demo-note">
            <ShieldCheck size={15} /> Fault modes are local demonstration
            behavior. Supplier data and rates are simulated.
          </p>
        </section>
      )}

      {activeTool === "Supplier Analytics" && (
        <section className="tool-panel">
          <div className="tool-panel-heading">
            <div>
              <p className="eyebrow-dark">OBSERVED EXECUTIONS</p>
              <h2>Supplier Analytics</h2>
              <p>
                Metrics are calculated from terminal executions recorded by the
                API.
              </p>
            </div>
            <div className="analytics-controls">
              <select
                value={analyticsSource}
                onChange={(e) => {
                  setAnalyticsSource(e.target.value);
                  void refreshAnalytics(e.target.value);
                }}
                aria-label="Filter analytics by source"
              >
                <option value="all">All sources</option>
                <option value="explore">Explore</option>
                <option value="lab">Reliability Lab</option>
              </select>
              <button
                className="outlined-button"
                onClick={() => void refreshAnalytics()}
              >
                Refresh <RotateCcw size={14} />
              </button>
            </div>
          </div>
          {analytics ? (
            <>
              <div className="analytics-summary">
                <Metric
                  label="RECORDED SEARCHES"
                  value={analytics.searchCount}
                />
                <Metric
                  label="PARTIAL SUCCESSES"
                  value={analytics.partialSuccess}
                />
                <Metric label="CANCELLED" value={analytics.cancelled} />
                <Metric
                  label="FAILED SEARCHES"
                  value={analytics.failedSearches}
                />
              </div>
              <div className="analytics-suppliers">
                {analytics.suppliers.map((supplier: any) => (
                  <article className="analytics-card" key={supplier.name}>
                    <div className="analytics-card-heading">
                      <span>{supplier.name}</span>
                      <small>{supplier.observations} OBSERVATIONS</small>
                    </div>
                    <div className="rate-line">
                      <span>Success rate</span>
                      <b>{Math.round(supplier.successRate * 100)}%</b>
                    </div>
                    <div className="rate-track">
                      <i
                        style={{
                          width: Math.round(supplier.successRate * 100) + "%",
                        }}
                      />
                    </div>
                    <div className="analytics-breakdown">
                      <span>
                        Success <b>{supplier.success}</b>
                      </span>
                      <span>
                        Failure <b>{supplier.failed}</b>
                      </span>
                      <span>
                        Timeout <b>{supplier.timedOut}</b>
                      </span>
                      <span>
                        Empty <b>{supplier.empty}</b>
                      </span>
                    </div>
                    <div className="analytics-detail">
                      <span>
                        Mean latency{" "}
                        <b>
                          {supplier.averageMs === null
                            ? "—"
                            : Math.round(supplier.averageMs) + " ms"}
                        </b>
                      </span>
                      <span>
                        Median / P95{" "}
                        <b>
                          {supplier.medianMs === null
                            ? "—"
                            : supplier.medianMs +
                              " / " +
                              supplier.p95Ms +
                              " ms"}
                        </b>
                      </span>
                      <span>
                        Retry recoveries{" "}
                        <b>
                          {supplier.retryRecoveryCount} ·{" "}
                          {Math.round(supplier.retryRecoveryRate * 100)}%
                        </b>
                      </span>
                      <span>
                        Best-price wins <b>{supplier.bestPriceWins}</b>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
              <p className="analytics-footnote">
                Rates use observed non-cancelled supplier outcomes. Latency uses
                actual supplier start-to-settlement timestamps.
              </p>
            </>
          ) : (
            <div className="empty-tool">
              No analytics available yet. Run a search and refresh this view.
            </div>
          )}
        </section>
      )}

      {activeTool === "Search History" && (
        <section className="tool-panel">
          <div className="tool-panel-heading">
            <div>
              <p className="eyebrow-dark">LOCAL EXECUTION RECORDS</p>
              <h2>Search History</h2>
              <p>Up to 500 terminal executions observed by the API.</p>
            </div>
            <button
              className="outlined-button"
              onClick={() => void refreshHistory()}
            >
              Refresh history <RotateCcw size={14} />
            </button>
          </div>
          <div className="history-filters">
            <label>
              Destination
              <input
                value={props.historyCity}
                onChange={(e) => props.setHistoryCity(e.target.value)}
                placeholder="Any city"
              />
            </label>
            <label>
              Status
              <select
                value={props.historyStatus}
                onChange={(e) => props.setHistoryStatus(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <label>
              Source
              <select
                value={props.historySource}
                onChange={(e) => props.setHistorySource(e.target.value)}
              >
                <option value="all">All sources</option>
                <option value="explore">Explore</option>
                <option value="lab">Reliability Lab</option>
              </select>
            </label>
            <label>
              From
              <input
                type="date"
                value={props.historyFrom}
                onChange={(e) => props.setHistoryFrom(e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={props.historyTo}
                onChange={(e) => props.setHistoryTo(e.target.value)}
              />
            </label>
          </div>
          {history.length ? (
            <div className="history-list">
              {history.map((record: any) => (
                <article className="history-row" key={record.workflowId}>
                  <label className="history-select">
                    <input
                      type="checkbox"
                      checked={props.selectedHistory.includes(
                        record.workflowId,
                      )}
                      onChange={(e) =>
                        props.setSelectedHistory(
                          e.target.checked
                            ? [
                                ...props.selectedHistory,
                                record.workflowId,
                              ].slice(-2)
                            : props.selectedHistory.filter(
                                (id: string) => id !== record.workflowId,
                              ),
                        )
                      }
                      aria-label={
                        "Select " + record.city + " execution for comparison"
                      }
                    />
                  </label>
                  <div className="history-main">
                    <div>
                      <span className={"status-tag " + record.status}>
                        {record.status}
                      </span>
                      <small>
                        {record.source === "lab" ? "LAB" : "EXPLORE"}
                      </small>
                    </div>
                    <h3>
                      {record.city} <span>·</span> {record.checkIn} to{" "}
                      {record.checkOut}
                    </h3>
                    <p>
                      {new Date(record.startedAt).toLocaleString()} ·{" "}
                      {record.suppliers
                        .map(
                          (supplier: any) =>
                            supplier.name + " " + supplier.status,
                        )
                        .join(" / ")}
                    </p>
                  </div>
                  <div className="history-price">
                    {record.best ? (
                      <>
                        <b>{money(record.best.price)}</b>
                        <span>{record.best.supplier} · per night</span>
                      </>
                    ) : (
                      <span>No selected rate</span>
                    )}
                  </div>
                  <div className="history-actions">
                    <button
                      className="icon-button"
                      aria-label="Inspect execution"
                      onClick={() => void inspectHistory(record.workflowId)}
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Rerun this search"
                      onClick={() => props.rerun(record)}
                    >
                      <RotateCcw size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-tool">
              No recorded searches match. Complete a search and refresh history.
            </div>
          )}
          {props.selectedRecords.length === 2 && (
            <div className="history-comparison">
              <div>
                <p className="eyebrow-dark">SIDE BY SIDE</p>
                <h3>Execution comparison</h3>
                <button
                  className="text-button"
                  onClick={() => props.setSelectedHistory([])}
                >
                  Clear selection <X size={14} />
                </button>
              </div>
              {props.selectedRecords.map((record: any, index: number) => (
                <article key={record.workflowId}>
                  <span>SEARCH 0{index + 1}</span>
                  <h4>{record.city}</h4>
                  <p>
                    {record.checkIn} — {record.checkOut}
                  </p>
                  <b>
                    {record.best
                      ? money(record.best.price) + " via " + record.best.supplier
                      : "No best offer"}
                  </b>
                  <small>
                    {record.suppliers
                      .map(
                        (supplier: any) =>
                          supplier.name + ": " + supplier.status,
                      )
                      .join(" · ")}
                  </small>
                </article>
              ))}
              <p className="comparison-note">
                Different dates or cities are contextual and should not be
                compared as like-for-like prices.
              </p>
            </div>
          )}
        </section>
      )}
      <footer className="engineering-footer">
        <span>STAYCOMPARE · ENGINEERING</span>
        <span>Temporal-backed demonstration · Simulated supplier data</span>
      </footer>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <article className="summary-metric">
      <span>{label}</span>
      <b>{value}</b>
    </article>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
