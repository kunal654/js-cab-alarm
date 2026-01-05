
    let alarmTimeout = null;
    let alarmAudio = null;
    let checkInterval = null;
    let motionPermissionGranted = false;
    
    const cabTimeInput = document.getElementById('cabTime');
    const alarmTimeDisplay = document.getElementById('alarmTime');
    const setAlarmBtn = document.getElementById('setAlarm');
    const cancelAlarmBtn = document.getElementById('cancelAlarm');
    const statusDiv = document.getElementById('status');
    const alarmScreen = document.getElementById('alarmScreen');
    const stopAlarmBtn = document.getElementById('stopAlarm');
    const countdownDiv = document.getElementById('countdown');
    
    // Create alarm sound
    function createAlarmSound() {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 800;
      oscillator.type = 'square';
      gainNode.gain.value = 0.3;
      
      return { oscillator, audioContext, gainNode };
    }
    
    // Calculate alarm time (1 hour before cab time)
    function calculateAlarmTime(cabTime) {
      const [hours, minutes] = cabTime.split(':').map(Number);
      let alarmHour = hours - 1;
      if (alarmHour < 0) alarmHour += 24;
      
      return `${String(alarmHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
    
    // Update alarm display
    cabTimeInput.addEventListener('change', function() {
      if (this.value) {
        const alarmTime = calculateAlarmTime(this.value);
        alarmTimeDisplay.textContent = formatTime(alarmTime);
        setAlarmBtn.disabled = false;
      }
    });
    
    function formatTime(time) {
      const [hours, minutes] = time.split(':').map(Number);
      const period = hours >= 12 ? 'PM' : 'AM';
      const displayHour = hours > 12 ? hours - 12 : (hours === 0 ? 12 : hours);
      return `${displayHour}:${String(minutes).padStart(2, '0')} ${period}`;
    }
    
    // Set alarm
    setAlarmBtn.addEventListener('click', function() {
      const cabTime = cabTimeInput.value;
      if (!cabTime) {
        alert('Please select a cab time');
        return;
      }
      
      const alarmTime = calculateAlarmTime(cabTime);
      const now = new Date();
      const alarm = new Date();
      const [alarmHours, alarmMinutes] = alarmTime.split(':').map(Number);
      
      alarm.setHours(alarmHours, alarmMinutes, 0, 0);
      
      // If alarm time is earlier than now, set for next day
      if (alarm <= now) {
        alarm.setDate(alarm.getDate() + 1);
      }
      
      const timeUntilAlarm = alarm - now;
      
      alarmTimeout = setTimeout(() => {
        triggerAlarm();
      }, timeUntilAlarm);
      
      setAlarmBtn.style.display = 'none';
      cancelAlarmBtn.style.display = 'block';
      cabTimeInput.disabled = true;
      
      statusDiv.className = 'status active';
      statusDiv.textContent = `Alarm set for ${formatTime(alarmTime)}`;
      
      // Request motion permission
      requestMotionPermission();
      
      // Start countdown
      updateCountdown(alarm);
    });
    
    // Update countdown
    function updateCountdown(alarmDate) {
      checkInterval = setInterval(() => {
        const now = new Date();
        const diff = alarmDate - now;
        
        if (diff <= 0) {
          clearInterval(checkInterval);
          countdownDiv.textContent = 'Alarm ringing!';
          return;
        }
        
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        
        countdownDiv.textContent = `Time remaining: ${hours}h ${minutes}m ${seconds}s`;
      }, 1000);
    }
    
    // Request motion sensor permission
    async function requestMotionPermission() {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try {
          const permission = await DeviceMotionEvent.requestPermission();
          motionPermissionGranted = permission === 'granted';
        } catch (error) {
          console.log('Motion permission not available');
        }
      } else {
        motionPermissionGranted = true; // Auto-granted on non-iOS devices
      }
    }
    
    // Trigger alarm
    function triggerAlarm() {
      alarmScreen.classList.add('active');
      
      // Start alarm sound
      alarmAudio = createAlarmSound();
      alarmAudio.oscillator.start();
      
      // Beep pattern
      setInterval(() => {
        alarmAudio.gainNode.gain.value = 0.3;
        setTimeout(() => {
          alarmAudio.gainNode.gain.value = 0;
        }, 200);
      }, 400);
      
      // Listen for motion
      if (motionPermissionGranted) {
        setupMotionDetection();
      }
    }
    
    // Motion detection to stop alarm
    function setupMotionDetection() {
      let lastX = 0, lastY = 0, lastZ = 0;
      const threshold = 15;
      
      window.addEventListener('devicemotion', function(e) {
        if (!alarmScreen.classList.contains('active')) return;
        
        const acc = e.accelerationIncludingGravity;
        if (!acc) return;
        
        const deltaX = Math.abs(acc.x - lastX);
        const deltaY = Math.abs(acc.y - lastY);
        const deltaZ = Math.abs(acc.z - lastZ);
        
        if (deltaX > threshold || deltaY > threshold || deltaZ > threshold) {
          stopAlarm();
        }
        
        lastX = acc.x;
        lastY = acc.y;
        lastZ = acc.z;
      });
    }
    
    // Stop alarm
    function stopAlarm() {
      alarmScreen.classList.remove('active');
      
      if (alarmAudio) {
        alarmAudio.oscillator.stop();
        alarmAudio.audioContext.close();
        alarmAudio = null;
      }
      
      resetAlarm();
    }
    
    // Cancel alarm
    cancelAlarmBtn.addEventListener('click', function() {
      if (alarmTimeout) {
        clearTimeout(alarmTimeout);
        alarmTimeout = null;
      }
      if (checkInterval) {
        clearInterval(checkInterval);
        checkInterval = null;
      }
      resetAlarm();
      statusDiv.textContent = 'Alarm cancelled';
      statusDiv.className = 'status';
    });
    
    // Manual stop button
    stopAlarmBtn.addEventListener('click', stopAlarm);
    
    // Reset alarm UI
    function resetAlarm() {
      setAlarmBtn.style.display = 'block';
      cancelAlarmBtn.style.display = 'none';
      cabTimeInput.disabled = false;
      countdownDiv.textContent = '';
    }
