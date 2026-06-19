function fitToWindow() {
    scale = Math.min(window.innerWidth / 480, window.innerHeight / 360)
    document.getElementById("viz").style.scale = `${scale} ${scale}`
    document.getElementById("viz").style.left = `${(window.innerWidth - 480 * scale) / 2}px`
    document.getElementById("viz").style.top = `${(window.innerHeight - 360 * scale) / 2}px`
}
window.onresize = () => {
    fitToWindow()
}
fitToWindow()

function uploaded(inputEl) {
    document.getElementById("inputLabel").innerText = "File uploaded: " + inputEl.files[0].name.length > 20 ? inputEl.files[0].name : (inputEl.files[0].name.slice(0, 17) + "...")
}

function detectBeatsRMS(channelData, sampleRate) {
    const windowSize = 2048
    const hopSize = 1024
    const timestamps = []
    
    let previousRMS = 0
    const thresholdRatio = 1.25
    const minSilenceThreshold = 0.03
    const minTimeBetweenBeats = 0.12
    
    let lastOnsetTime = -minTimeBetweenBeats

    for (let i = 0; i < channelData.length - windowSize; i += hopSize) {
        let sumOfSquares = 0

        for (let j = 0; j < windowSize; j++) {
            const sample = channelData[i + j]
            sumOfSquares += sample * sample
        }
        
        const currentRMS = Math.sqrt(sumOfSquares / windowSize)
        const currentTime = i / sampleRate

        if (currentRMS > previousRMS * thresholdRatio && 
            currentRMS > minSilenceThreshold && 
            (currentTime - lastOnsetTime) > minTimeBetweenBeats) {
            
            timestamps.push(Number(currentTime.toFixed(2)))
            lastOnsetTime = currentTime
        }

        previousRMS = currentRMS
    }

    return timestamps
}

function play_song() {
    const fileInput = document.getElementById('audio-file')
    const file = fileInput.files[0]
    const fallbackAudioFile = 'allmyfellas.mp3'
    const usingUploadedFile = Boolean(file)

    const audioContext = new (window.AudioContext || window.webkitAudioContext)()

    const fileURL = usingUploadedFile ? URL.createObjectURL(file) : fallbackAudioFile
    
    const audioPlayer = new Audio()
    audioPlayer.src = fileURL
    audioPlayer.controls = true

    const audioBufferPromise = usingUploadedFile
        ? file.arrayBuffer()
        : fetch(fallbackAudioFile).then((response) => {
            if (!response.ok) {
                throw new Error(`Failed to load fallback audio: ${response.status}`)
            }
            return response.arrayBuffer()
        })

    audioBufferPromise
        .then((arrayBuffer) => {
            return audioContext.decodeAudioData(arrayBuffer)
        })
        .then((audioBuffer) => {
            const channelData = audioBuffer.getChannelData(0)
            const sampleRate = audioBuffer.sampleRate

            const timestamps = detectBeatsRMS(channelData, sampleRate)
            console.log("Track analyzed. Starting playback...")

            audioPlayer.play()
            document.getElementById("ui").hidden = true
            let numSubs = findLongestConsecutiveLength(timestamps)
            let numLoaded = 0
            for (let i = 0; i < numSubs; i++) {
                document.getElementById("viz").innerHTML += `
                    <div class="overlay" id="sub${i}">
                        <video autoplay muted loop id="sub${i}in">
                            <source src="empire.mp4" type="video/mp4">
                        </video>
                    </div>`
                document.getElementById(`sub${i}in`).onloadeddata = () => {
                    numLoaded++;
                    if (numLoaded === numSubs) {
                        console.log("All subs loaded, starting timeline playback...")
                        audioPlayer.play()
                        startTimelinePlayback(audioPlayer, timestamps, numSubs)
                    }
                }
            }
        })
        .catch((error) => {
            console.error("Error:", error)
        })
        .finally(() => {
            if (usingUploadedFile) {
                URL.revokeObjectURL(fileURL)
            }
        });
}

var lastUsedSub = 0
function startTimelinePlayback(player, timestamps, numSubs) {
    let currentIndex = 0

    function checkTimeline() {
        if (player.paused || player.ended) {
            if (player.ended) currentIndex = 0
            return
        }

        const currentTime = player.currentTime

        if (currentIndex < timestamps.length && currentTime >= timestamps[currentIndex]) {
            let sub1 = document.getElementById(`sub${lastUsedSub}`)
            sub1.hidden = false

            l = Math.random() * 400 + 40
            t = Math.random() * 300 + 30
            w = Math.max(0, Math.random() * (440 - l - 50)) + 50
            h = Math.max(0, Math.random() * (330 - t - 50)) + 50
            sub1.style.left = `${l}px`
            sub1.style.top = `${t}px`
            sub1.style.width = `${w}px`
            sub1.style.height = `${h}px`

            sub1.style.rotate = `${Math.random() * 10 - 5}deg`

            let sub1in = document.getElementById(`sub${lastUsedSub}in`)
            sub1in.style.marginLeft = `-${l}px`
            sub1in.style.marginTop = `-${t}px`


            setTimeout(() => {
                sub1.hidden = true
            }, 1000)
            
            let main = document.getElementById("main")

            if (main.currentTime < 40) {
                sub1in.currentTime = Math.random() * (main.duration - 50) + 50
            } else if (main.currentTime < 50) {
                sub1in.currentTime = Math.random() * 20
            } else {
                sub1in.currentTime = Math.random() * 40
            }

            currentIndex++
            lastUsedSub = (lastUsedSub + 1) % numSubs
        }

        requestAnimationFrame(checkTimeline)
    }

    player.addEventListener('play', () => {
        requestAnimationFrame(checkTimeline)
    });
    
    requestAnimationFrame(checkTimeline)

    player.addEventListener('seeking', () => {
        const searchTime = player.currentTime
        currentIndex = timestamps.findIndex(t => t >= searchTime)
        if (currentIndex === -1) currentIndex = timestamps.length
    })
}

function findLongestConsecutiveLength(arr) {
    if (arr.length === 0) return 0

    let maxLength = 1
    let startIdx = 0

    for (let endIdx = 1; endIdx < arr.length; endIdx++) {
        if (arr[endIdx] - arr[startIdx] < 1) {
            let currentLength = endIdx - startIdx + 1
            maxLength = Math.max(maxLength, currentLength)
        } else {
            while (arr[endIdx] - arr[startIdx] >= 1) {
                startIdx++
            }
        }
    }

    return maxLength
}