const apiKey = "e5ddc45852c69ac5c6a6a75a6e3dc09b"
const searchCity = document.querySelector('.cityInput')
const city = document.querySelector('.cityLocation')
const temprature = document.querySelector('.degree')
const description = document.querySelector('.weatherDescription')
const feelsLike = document.querySelector('.feelsLike')
const time = document.querySelector('.dateTime')
const weatherIcon = document.querySelector('.weatherIcon')
const UVindex = document.querySelector('.UVValue')
const WindStatus = document.querySelector('.WValue')
const Humidity = document.querySelector('.HValue')
const Visibility = document.querySelector('.VValue')
const AirQuality = document.querySelector('.AQValue')
const Sunrise = document.querySelector('.riseValues')
const Sunset = document.querySelector('.setValues')

function findCityInfo (event){
    event.preventDefault();
    const location = searchCity.value
    const url = `https://api.openweathermap.org/data/2.5/weather?appid=${apiKey}&q=${location}&units=metric`
    fetch(url)
    .then((response) => response.json())
    .then((data)=>{
        console.log(data)
        city.innerHTML = data.name + ", " + data.sys.country
        description.innerHTML = data.weather[0].description
        temprature.innerHTML = Math.round(data.main.temp) + "°C"
        weatherIcon.style.backgroundImage = `url('https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png')`;
        feelsLike.innerHTML = "Feels Like: " + Math.round(data.main.feels_like) + "°C"
        Humidity.innerHTML = data.main.humidity + "%"
        WindStatus.innerHTML = Math.round(data.wind.speed*3.6) + " km/h"
        Visibility.innerHTML = data.visibility / 1000 + " km"
        Sunrise.innerHTML = new Date(data.sys.sunrise * 1000).toLocaleTimeString([],{ hour: '2-digit', minute: '2-digit'})
        Sunset.innerHTML = new Date(data.sys.sunset * 1000).toLocaleTimeString([],{ hour: '2-digit', minute: '2-digit'})

        const lat = data.coord.lat
        const lon = data.coord.lon
        const geocodeUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=uv_index_max`; 
        fetch(geocodeUrl)
        .then((res) => res.json())
        .then((geocodedata) => {
            console.log(geocodedata)
            let uv = Math.round(geocodedata.daily.uv_index_max[0])
            if (uv <=2){
                UVindex.innerHTML = "Low"
            }else if( uv <=5){
                UVindex.innerHTML = "Moderate"
            }else if( uv <=7){
                UVindex.innerHTML = "High"
            }else if( uv <=10){
                UVindex.innerHTML = "Very High"
            }else if( uv >=11){
                UVindex.innerHTML = "Extreme"
            }
        })
       const airurl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`
       fetch(airurl)
       .then((response) => response.json())
       .then((data) => {
        console.log(data)
        let air = data.list[0].main.aqi;
        const airQualityLevels = [
            '',            // index 0 not used (AQI starts from 1)
            'Good',
            'Fair',
            'Moderate',
            'Poor',
            'Very Poor'
        ];
      
        AirQuality.innerHTML = airQualityLevels[air]
       })

        
    })
    searchCity.value= ""
}

document.querySelector('.weatherForm').addEventListener('submit', findCityInfo);