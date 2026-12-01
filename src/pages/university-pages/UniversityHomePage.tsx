import React, { useEffect, useState } from "react";
import { COUNTRIES, useUniversities } from "@/lib/Universities";
import UniversityList from "@/components/UniversityList";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Search, X, Loader2, GraduationCap, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import UniversityHomePageSkeleton from "@/Loaders/LandingPages/UniversityHomePageSkeleton";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import Pagination from "./Pagination";

const normalizeCountry = (value?: string | null) => {
  const country = value?.trim().replace(/-/g, " ").toLowerCase();

  const aliases: Record<string, string> = {
    usa: "USA",
    us: "USA",
    "united states": "USA",
    "united states of america": "USA",

    uk: "UK",
    gb: "UK",
    gbr: "UK",
    "united kingdom": "UK",
    "great britain": "UK",

    canada: "Canada",
    ca: "Canada",
    can: "Canada",

    all: "All",
  };

  return aliases[country || "all"] || "All";
};

const UniversityHomePage: React.FC = () => {
  const navigate = useNavigate();
  const { country } = useParams<{ country?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPage = Number(searchParams.get("page"));

  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const selectedCountry = normalizeCountry(
    country || searchParams.get("country") || "All",
  );

  const searchQuery = searchParams.get("search") || "";

  const [searchInput, setSearchInput] = useState(searchQuery);

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const value = searchInput.trim();

      if (value === searchQuery) return;

      setSearchParams(
        (previous) => {
          const params = new URLSearchParams(previous);

          params.set("page", "1");

          if (value) {
            params.set("search", value);
          } else {
            params.delete("search");
          }

          return params;
        },
        { replace: true },
      );
    }, 400);

    return () => window.clearTimeout(timer);
  }, [searchInput, searchQuery, setSearchParams]);

  const {
    data: UNIVERSITIES,
    isError,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useUniversities(page, selectedCountry, searchQuery);

  useEffect(() => {
    if (isError) {
      toast.error("Failed to load universities", {
        id: "university-fetch-error",
      });

      console.error("University API error:", error);
    }
  }, [isError, error]);

  const handleCountryChange = (value: string) => {
    const normalizedCountry = normalizeCountry(value);

    const params = new URLSearchParams();

    params.set("page", "1");

    if (searchInput.trim()) {
      params.set("search", searchInput.trim());
    }

    const path =
      normalizedCountry === "All"
        ? "/explore-universities"
        : `/explore-universities/${encodeURIComponent(normalizedCountry)}`;

    navigate({
      pathname: path,
      search: `?${params.toString()}`,
    });
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchInput(e.target.value);
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      const value = searchInput.trim();

      params.set("page", "1");

      if (value) {
        params.set("search", value);
      } else {
        params.delete("search");
      }

      return params;
    });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > (UNIVERSITIES?.pagination?.pageCount || 1)) {
      return;
    }

    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);

      params.set("page", newPage.toString());

      return params;
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const clearSearch = () => {
    setSearchInput("");

    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);

      params.delete("search");
      params.set("page", "1");

      return params;
    });
  };

  const resetFilters = () => {
    setSearchInput("");

    navigate("/explore-universities?page=1");
  };

  const displayedUniversities = UNIVERSITIES?.universities ?? [];

  const totalPages = Math.max(1, UNIVERSITIES?.pagination?.pageCount || 1);

  const totalUniversities =
    UNIVERSITIES?.pagination?.total ?? displayedUniversities.length;

  const hasFilters = selectedCountry !== "All" || searchInput.trim() !== "";

  if (isLoading && !UNIVERSITIES) {
    return <UniversityHomePageSkeleton />;
  }

  return (
    <main>
      <div
        className="relative overflow-hidden bg-cover bg-center bg-no-repeat pt-36 pb-20"
        style={{
          backgroundImage:
            "url('/assets/images/universitiess/universityHomeBg.webp')",
        }}
      >
        <div className="absolute inset-0 bg-black/70" />

        <div className="relative z-10 mb-6 container mx-auto max-w-6xl p-4">
          <div
            className="mx-auto max-w-3xl rounded-xl p-6 text-center text-white shadow"
            data-aos="fade-down-right"
          >
            <h2
              className="text-3xl font-bold text-red-600 sm:text-4xl"
              data-aos-delay="200"
            >
              Explore Top Universities
            </h2>

            <p
              className="mt-2 text-sm opacity-90 sm:text-base"
              data-aos-delay="300"
            >
              Filter by country and search to find the right match.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1400px] px-4">
        <div className="relative z-10 -mt-16 flex justify-center px-2 sm:px-4">
          <div
            className="flex w-full max-w-md flex-col space-y-3 rounded-xl bg-white p-6 shadow-lg sm:p-8"
            data-aos="zoom-in-up"
            data-aos-delay="100"
          >
            <label
              htmlFor="countrySelect"
              className="text-center text-xl font-semibold text-gray-900 sm:text-2xl"
            >
              Select Country
            </label>

            <Select value={selectedCountry} onValueChange={handleCountryChange}>
              <SelectTrigger
                id="countrySelect"
                className="h-12 w-full rounded-lg border border-gray-300 px-4 text-gray-700 transition focus:border-red-400 focus:ring-2 focus:ring-red-200"
              >
                <SelectValue placeholder="Select a country" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="All">All Countries</SelectItem>

                {COUNTRIES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mx-auto mb-6 mt-8 flex w-full flex-col items-start justify-between gap-4 px-2 md:flex-row md:items-center md:px-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm font-medium text-gray-700 sm:text-base md:text-lg">
              Showing{" "}
              <span className="font-semibold text-red-600">
                {displayedUniversities.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-red-600">
                {totalUniversities}
              </span>{" "}
              universities
              {selectedCountry !== "All" && (
                <span>
                  {" "}
                  in{" "}
                  <span className="font-semibold text-red-600">
                    {selectedCountry}
                  </span>
                </span>
              )}
            </div>

            {isFetching && (
              <Loader2 size={17} className="animate-spin text-red-600" />
            )}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex w-full items-center rounded-lg border border-gray-300 bg-white shadow-sm transition-all duration-300 focus-within:border-red-400 focus-within:ring-2 focus-within:ring-red-100 md:w-96"
          >
            <input
              type="text"
              placeholder="Search universities..."
              value={searchInput}
              onChange={handleSearchChange}
              aria-label="Search universities"
              className="min-w-0 flex-1 rounded-lg bg-transparent px-4 py-3 text-sm text-gray-700 outline-none placeholder:text-gray-400 sm:text-base"
            />

            {searchInput && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="p-2 text-gray-400 transition hover:text-red-600"
              >
                <X size={18} />
              </button>
            )}

            <button
              type="submit"
              aria-label="Search universities"
              className="p-3 text-gray-500 transition hover:text-red-600"
            >
              <Search size={20} />
            </button>
          </form>
        </div>

        {hasFilters && (
          <div className="mb-6 flex flex-wrap items-center gap-2 px-2 md:px-4">
            {selectedCountry !== "All" && (
              <button
                type="button"
                onClick={() => handleCountryChange("All")}
                className="inline-flex items-center gap-2 rounded-full border border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-700"
              >
                {selectedCountry}

                <X size={14} />
              </button>
            )}

            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-100 px-4 py-2 text-sm text-gray-700"
              >
                {searchQuery}

                <X size={14} />
              </button>
            )}

            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 text-sm font-semibold text-red-600 hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}

        {isError ? (
          <div className="my-8 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <GraduationCap size={48} className="mb-4 text-gray-400" />

            <h3 className="text-xl font-semibold text-gray-900">
              Unable to load universities
            </h3>

            <p className="mt-2 text-sm text-gray-500">Please try again.</p>

            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        ) : isFetching && !displayedUniversities.length ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center gap-3">
            <Loader2 size={35} className="animate-spin text-red-600" />

            <p className="text-sm text-gray-500">Finding universities...</p>
          </div>
        ) : displayedUniversities.length === 0 ? (
          <div className="my-8 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-gray-200 bg-gray-50 p-8 text-center">
            <GraduationCap size={52} className="mb-4 text-gray-400" />

            <h3 className="text-xl font-bold text-gray-800">
              No universities found
            </h3>

            <p className="mt-2 max-w-md text-sm leading-relaxed text-gray-500">
              Try selecting another country or searching with a different
              university name.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 rounded-lg bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div
            aria-busy={isFetching}
            className={`transition-opacity duration-200 ${
              isFetching ? "opacity-60" : "opacity-100"
            }`}
          >
            <UniversityList universities={displayedUniversities} />
          </div>
        )}

        {!isError && displayedUniversities.length > 0 && totalPages > 1 && (
          <div className="py-8">
            <Pagination
              currentPage={page}
              onPageChange={handlePageChange}
              totalPages={totalPages}
            />
          </div>
        )}

        <div className="h-8" />
      </div>
    </main>
  );
};

export default UniversityHomePage;
