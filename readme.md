# Weather Website

A responsive weather dashboard built with HTML, CSS, and JavaScript.

## Features

- Current weather conditions
- City search and autocomplete
- Geolocation-based weather
- Weekly forecast
- Weather alerts
- UV index
- Wind speed
- Humidity
- Visibility
- Air quality
- Recent searches stored in the browser

## Requirements

- A modern web browser
- Python 3, or another local web server
- An OpenWeatherMap API key with access to the APIs used by this project

## Setup

1. Clone the repository:

   git clone https://github.com/Emmanuel27121/Weather-website.git
   cd Weather-website

2. Create config.js.

3. Add your OpenWeatherMap API key:

        window.config = {
        WeatherAPIKey: "YOUR_API_KEY"
        };

4. Start a local server:

    py -m http.server 8000


5. Vist http://localhost:8000.