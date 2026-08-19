/**
 * Weather Website
 * Handles geolocation, fetching weather data, displaying current conditions, 
 * weekly forecast, and weather alerts, and city search with autocomplete suggestions.
 */

// =========================================================================
// Global Configuration and State Variables
// =========================================================================
const apiKey = window.config.WeatherAPIKey;
const searchCity = document.querySelector('.cityInput');
const city = document.querySelector('.cityLocation');
const temperature = document.querySelector('.degree');
const description = document.querySelector('.weatherDescription');
const feelsLike = document.querySelector('.feelsLike');
const time = document.querySelector('.dateTime');
const weatherIcon = document.querySelector('.weatherIcon');
const UVindex = document.querySelector('.UVValue');
const WindStatus = document.querySelector('.WValue');
const Humidity = document.querySelector('.HValue');
const Visibility = document.querySelector('.VValue');
const AirQuality = document.querySelector('.AQValue');
const Sunrise = document.querySelector('.riseValues');
const Sunset = document.querySelector('.setValues');
const WeeklyForecast = document.querySelector('.weeklyForecast');
const alertEl = document.querySelector('.weatherAlerts');
const MAX_RECENT_ITEMS = 5;
// Latitude and Longitude for selected city (either from search or geolocation)
let selectedLat = null;
let selectedLon = null;
let autoRefreshTimer = null;
let lastlat = null;
let lastlon = null;
const refreshMinutes = 60;

const FALLBACK_CITY = { name: "Halifax", country: "CA" , lat: 44.6488, lon: -63.5752 };

// =========================================================================
// Core UI Rendering Functions
// =========================================================================

/**
 * Sets a visual loading state across the primary weather displays.
 * @param {string} message - The loading message to display to the user.
 */
function setLoading(message = 'Loading...') {
  city.textContent = message;
  description.textContent = '';
  temperature.textContent = '';
  weatherIcon.style.backgroundImage = '';
  feelsLike.textContent = '';
  time.textContent = '';
}

/**
 * Validates, formats, and updates the HTML UI with the fetched weather data payload.
 * Also initiates sub-fetches for Air Quality indices and UV parameters.
 * @param {Object} data - The raw JSON response from OpenWeatherMap OneCall 3.0 API.
 * @param {string} cityName - The name of the city for which to display weather data.
 */
function renderWeatherData(data, cityName) {
  const current = data.current;
  
  // Update primary geographical and standard weather data elements
  city.innerHTML = cityName;
  
  // Capitalize the first letter of the description string
  const rawDesc = current.weather[0].description;
  description.innerHTML = rawDesc.charAt(0).toUpperCase() + rawDesc.slice(1);
  
  temperature.innerHTML = Math.round(current.temp) + "°C";
  weatherIcon.style.backgroundImage = `url('https://openweathermap.org/img/wn/${current.weather[0].icon}@2x.png')`;
  feelsLike.innerHTML = "Feels Like: " + Math.round(current.feels_like) + "°C";
  Humidity.innerHTML = current.humidity + "%";
  
  // FIX: Fixed property reference from .speed to .wind_speed for OneCall 3.0 schemas
  WindStatus.innerHTML = Math.round(current.wind_speed * 3.6) + " km/h"; 
  Visibility.innerHTML = current.visibility / 1000 + " km"; // Convert meters to kilometers

  // Format UNIX timestamps into human-readable local time strings
  Sunrise.innerHTML = new Date(current.sunrise * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  Sunset.innerHTML = new Date(current.sunset * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const lat = data.lat;
  const lon = data.lon;

  displayWeeklyForecast(data.daily);
  displayAlerts(data.alerts);

  // Fetch and classify UV Index metrics using Open-Meteo API endpoints
  const uvUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=uv_index_max`;
  fetch(uvUrl)
    .then((res) => res.json())
    .then((uvData) => {
      let uv = Math.round(uvData.daily.uv_index_max[0]);
      if (uv <= 2) UVindex.innerHTML = "Low";
      else if (uv <= 5) UVindex.innerHTML = "Moderate";
      else if (uv <= 7) UVindex.innerHTML = "High";
      else if (uv <= 10) UVindex.innerHTML = "Very High";
      else if (uv >= 11) UVindex.innerHTML = "Extreme";
    });

  // Fetch and resolve Air Quality index metrics through OpenWeatherMap Pollution API
  const airurl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`;
  fetch(airurl)
    .then((res) => res.json())
    .then((airData) => {
      let air = airData.list[0].main.aqi;
      const airQualityLevels = ["", "Good", "Fair", "Moderate", "Poor", "Very Poor"];
      AirQuality.innerHTML = airQualityLevels[air];
    });
}

// =========================================================================
// Data Fetching and Local Storage Management
// =========================================================================

/**
 * Consolidated Fetch System: Uses OneCall 3.0 to download core data metrics.
 * Eliminates redundant legacy endpoints to protect your monthly subscription caps.
 * @param {number} lat - Target coordinate Latitude.
 * @param {number} lon - Target coordinate Longitude.
 * @param {string} cityName - Formatted context name string representing target view.
 */
async function loadWeatherUnified(lat, lon, cityName) {
  try {
    setLoading("Loading weather...");
    
    // Core all-in-one endpoint request
    const oneCallUrl = `https://api.openweathermap.org/data/3.0/onecall?lat=${lat}&lon=${lon}&exclude=minutely,hourly&units=metric&appid=${apiKey}`;
    const response = await fetch(oneCallUrl);
    const data = await response.json();

    if (!response.ok) {
      city.textContent = "Could not load weather";
      description.textContent = data.message || 'Failed to load weather data.';
      return;
    }

    // Cache the updated target framework locally
    const cacheData = {
      timestamp: Date.now(),
      cityName: cityName,
      weatherData: data
    };
    localStorage.setItem('weatherCache', JSON.stringify(cacheData));

    // Update tracking hooks for automated background timers
    lastlat = lat;
    lastlon = lon;

    renderWeatherData(data, cityName);

  } catch (error) {
    console.error("Error loading weather data:", error);
    city.textContent = "Could not load weather";
    description.textContent = "An error occurred while fetching weather data.";
  }
}

/**
 * Builds HTML sub-structures dynamically to map out 7 days of future forecasts.
 * @param {Array} days - Explicit array structures containing temporal data nodes.
 */
function displayWeeklyForecast(days) {
  WeeklyForecast.innerHTML = '';

  if (!days) return;

  // Slice parameters skip current day index [0] to extract subsequent 7 week blocks
  days.slice(1, 8).forEach(day => {
    const date = new Date(day.dt * 1000).toLocaleDateString("en-US", { weekday: 'short' });
    const icon = day.weather[0].icon;
    const tempMax = Math.round(day.temp.max);
    const tempMin = Math.round(day.temp.min);

    WeeklyForecast.innerHTML += `
      <div class="forecastDay">
        <p>${date}</p>
        <img src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="Weather icon">
        <p>${tempMax}°C / ${tempMin}°C</p>
      </div>
    `;
  });
}

/**
 * Conditionally sets up severe warning components based on API parameters.
 * @param {Array|undefined} alerts - Collections containing meteorologic hazard payloads.
 */
function displayAlerts(alerts) {
  alertEl.innerHTML = "";

  if (!alerts || alerts.length === 0) {
    alertEl.innerHTML = "<p>No weather alerts</p>";
    return;
  }

  alerts.forEach(alert => {
    // Truncate description length to standard length bounds
    const shortText = alert.description.substring(0, 200) + "...";

    alertEl.innerHTML += `
      <div class="alert">
        <h3>${alert.event}</h3>
        <p>${shortText}</p>
      </div>`;
  });
}

// =========================================================================
// Geolocation and Search Form Handling
// =========================================================================

/**
 * Evaluates the text criteria or coordinate references inside the input panel elements 
 * to parse a dedicated search payload target string.
 * @param {Event} event - Browser DOM submission Event object instance.
 */
// FIX: Added 'async' keyword here to handle downstream await parameters legally
async function findCityInfo(event) {
  event.preventDefault();
  const locationQuery = searchCity.value.trim();
  if(!locationQuery) return;

  // Prioritize autocomplete coordinate parameters before choosing raw text values
  if (selectedLat !== null && selectedLon !== null) {
    await loadWeatherUnified(selectedLat, selectedLon, locationQuery);
    clearSearchState();
    return;
  }

  try {
    setLoading("Locating city...");
    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(locationQuery)}&limit=1&appid=${apiKey}`;
    const geoRes = await fetch(geoUrl);
    const geoData = await geoRes.json();

    if (geoRes.ok && geoData && geoData.length > 0) {
      const match = geoData[0];
      const nameString = `${match.name}${match.state ? ', ' + match.state : ''}, ${match.country}`;
      await loadWeatherUnified(match.lat, match.lon, nameString);
    } else {
      city.textContent = "City not found";
      description.textContent = "Please check your spelling or try a different location.";
    }

  } catch (error) {
    console.error("Geocoding transaction failure:", error);
    city.textContent = "Error locating city";
  }

  clearSearchState();
}

function clearSearchState() {
  selectedLat = null;
  selectedLon = null;
  searchCity.value = "";
}

// Flush stored lat/lon details if user overrides values by manual typing updates
searchCity.addEventListener('input', () => {
  selectedLat = null;
  selectedLon = null;
});

/**
 * Initializes workflow using native browser standard navigation geolocation data.
 * Cascades gracefully onto default fallback definitions ("Halifax") upon network failure.
 */
function loadWeatherByLocation() {
  if (!("geolocation" in navigator)) {
    loadFallbackLocation();
    return;
  }

  setLoading("Getting location...");

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;

      let displayTitle = `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
      try {
        const revGeoUrl = `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${apiKey}`;
        const rgRes = await fetch(revGeoUrl);
        const rgData = await rgRes.json();
        if (rgRes.ok && rgData && rgData.length > 0) {
          displayTitle = `${rgData[0].name}${rgData[0].state ? ', ' + rgData[0].state : ''}, ${rgData[0].country}`;
        }
      } catch (e) {
        console.warn("Reverse geocoding failed, using coordinates as title:", e);
      }

      await loadWeatherUnified(lat, lon, displayTitle);
      startAutoRefresh();
    },
    (err) => {
      console.error("Error getting location:", err);
      loadFallbackLocation();
    },
    {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 10 * 60 * 1000 // Cache hardware location readouts for 10 minutes
    }
  );
}

function loadFallbackLocation() {
  const title = `${FALLBACK_CITY.name}, ${FALLBACK_CITY.country}`;
  loadWeatherUnified(FALLBACK_CITY.lat, FALLBACK_CITY.lon, title);
  startAutoRefresh();
}

// =========================================================================
// Automated Interval Update Strategies
// =========================================================================

/**
 * Spawns an interval timer thread checking and updating records based on configured minutes.
 */
function startAutoRefresh() {
  stopAutoRefresh();

  autoRefreshTimer = setInterval(() => {
    if (lastlat !== null && lastlon !== null) {
      const currentLabel = city.textContent || "Current Location";
      loadWeatherUnified(lastlat, lastlon, currentLabel);
    } else {
      loadWeatherByLocation();
    }
  }, refreshMinutes * 60 * 1000);
}

/**
 * Safely structuralizes clear-out hooks to terminate automated timing handlers.
 */
function stopAutoRefresh() {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
}

// =========================================================================
// Initialization Lifecycle Rules
// =========================================================================
window.addEventListener("load", () => {
  const cachedData = localStorage.getItem('weatherCache');

  // Verify whether cached resources fit within a 10-minute validity threshold
  if (cachedData) {
    const parsedCache = JSON.parse(cachedData);
    const timeDiff = Date.now() - parsedCache.timestamp;
    const tenMinutes = 10 * 60 * 1000;

    if (timeDiff < tenMinutes) {
      console.log("Using cached weather data");
      
      // FIX: Fixed property reference names from legacy .coord structures to OneCall root layers
      lastlat = parsedCache.weatherData.lat;
      lastlon = parsedCache.weatherData.lon;

      renderWeatherData(parsedCache.weatherData, parsedCache.cityName);
      startAutoRefresh();
      return;
    }
  }
  // Otherwise default to locating device hardware metrics directly
  loadWeatherByLocation();
});

document.querySelector('.weatherForm').addEventListener('submit', findCityInfo);

// =========================================================================
// Autocomplete City Search Implementation
// =========================================================================
const suggestionsEl = document.querySelector('.suggestions');
let debounceTimer = null;
let activeIndex = -1;
let lastResults = [];

/**
 * Limits high-frequency invocation patterns targeting expensive fetch logic routines.
 * @param {Function} fn - Target programmatic callback parameter function.
 * @param {number} delay - Postponement timing thresholds in milliseconds.
 */
function debounce(fn, delay = 300) {
  return (...args) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Dispatches geographic queries to extract potential match coordinates.
 * @param {string} query - Clean keyword representation data string.
 */
async function fetchCitySuggestions(query) {
  const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=6&appid=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  return res.json();
}

/**
 * Generates interactive drop-down items from successful API geographical matches.
 * @param {Array} items - Parsed response payload matching city names.
 */
function showSuggestions(items) {
  lastResults = items;
  activeIndex = -1;

  if (!items.length) {
    suggestionsEl.classList.add('hidden');
    suggestionsEl.innerHTML = '';
    return;
  }

  suggestionsEl.innerHTML = items.map((c, idx) => {
    const label = `${c.name}${c.state ? ', ' + c.state : ''}, ${c.country}`;
    return `<li data-idx="${idx}">${label}</li>`;
  }).join('');

  suggestionsEl.classList.remove('hidden');
}

/**
 * Hides drop-down popover boxes and resets index counts.
 */
function hideSuggestions() {
  suggestionsEl.classList.add('hidden');
  suggestionsEl.innerHTML = '';
  activeIndex = -1;
}

function saveToSearchHistory(name, lat, lon) {
  let history = JSON.parse(localStorage.getItem('weatherHistory')) || [];

  history = history.filter(item => item.name.toLowerCase() !== name.toLowerCase());

  history.unshift({ name, lat, lon });

  if (history.length > MAX_RECENT_ITEMS) {
    history = history.slice(0, MAX_RECENT_ITEMS);
  }

  localStorage.setItem('weatherHistory', JSON.stringify(history));
  renderSearchHistory();
}

function renderSearchHistory() {
  const history = JSON.parse(localStorage.getItem('weatherHistory')) || [];

  if (history.length ===0) {
    recentSearchesEl.classList.add('hidden');
    recentSearchesEl.innerHTML = '';
    return;
  }

  recentSearchesEl.innerHTML = history.map((item, idx) => {
    const shortName = item.name.split(',')[0];
    return `<button class="recent-badge" data-idx="${idx}">${shortName}</button>`;
  }).join('');

  recentSearchesEl.classList.remove('hidden');
}

recentSearchesEl.addEventListener('click', (e) => {
  const button = e.target.closest('.recent-badge');
  if (!button) return;

  const idx = Number(button.dataset.idx);
  const history = JSON.parse(localStorage.getItem('weatherHistory')) || [];
  const targetCity = history[idx];

  if (targetCity) {
    console.log(`Loading weather for ${targetCity.name} from search history`);
    loadWeatherUnified(targetCity.lat, targetCity.lon, targetCity.name);
  }
});

// Wrapper to prevent text inputs from flooding the network during typing loops
const onType = debounce(async () => {
  const q = searchCity.value.trim();

  // Enforce a minimum boundary check limit of 3 characters before processing lookup requests
  if (q.length < 3) {
    hideSuggestions();
    return;
  }

  const results = await fetchCitySuggestions(q);
  showSuggestions(results);
}, 300);

searchCity.addEventListener('input', onType);

// Click selections inside the element suggestion rows populate target search terms
suggestionsEl.addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (!li) return;

  const idx = Number(li.dataset.idx);
  const chosen = lastResults[idx];
  if (!chosen) return;

  searchCity.value = `${chosen.name}${chosen.state ? ', ' + chosen.state : ''}, ${chosen.country}`;
  selectedLat = chosen.lat;
  selectedLon = chosen.lon;

  hideSuggestions();
  searchCity.focus();
});

// Capture keyboard arrows to provide drop-down focus alternatives
searchCity.addEventListener('keydown', (e) => {
  const items = [...suggestionsEl.querySelectorAll('li')];
  if (suggestionsEl.classList.contains('hidden') || !items.length) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = (activeIndex + 1) % items.length;
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = (activeIndex - 1 + items.length) % items.length;
  } else if (e.key === 'Enter') {
    // If popover menus are active while enter is pressed, force element selection click
    if (activeIndex >= 0) {
      e.preventDefault();
      items[activeIndex].click();
    }
    return;
  } else if (e.key === 'Escape') {
    hideSuggestions();
    return;
  }

  // Handle active highlighting CSS configurations based on keys
  items.forEach((li, i) => li.classList.toggle('active', i === activeIndex));
});

// Dismiss elements safely when user actions fall completely outside context containers
document.addEventListener('click', (e) => {
  if (!e.target.closest('.weatherForm')) hideSuggestions();
});