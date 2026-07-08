/**
 * Vercel Speed Insights initialization
 * This script initializes Vercel Speed Insights for the Greenwood School Clinic System
 */
(function() {
  'use strict';
  
  // Initialize the Speed Insights queue
  if (window.si) return;
  
  window.si = function() {
    window.siq = window.siq || [];
    window.siq.push(arguments);
  };
  
  // Load the Speed Insights script from Vercel
  var script = document.createElement('script');
  script.src = '/_vercel/speed-insights/script.js';
  script.defer = true;
  script.setAttribute('data-sdkn', '@vercel/speed-insights');
  script.setAttribute('data-sdkv', '2.0.0');
  
  script.onerror = function() {
    console.log('[Vercel Speed Insights] Failed to load script. Please check if content blockers are enabled.');
  };
  
  document.head.appendChild(script);
})();
