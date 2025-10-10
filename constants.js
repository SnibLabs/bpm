(function(){
  // Centralized direction order and arrow colors used by all renderers
  const DIRECTIONS = ['left','down','up','right'];
  // Updated to match requested palette:
  // Left = Purple, Down = Pink, Up = Teal, Right = Yellow
  const ARROW_COLORS = {
    left:  '#9c27b0', // Purple
    down:  '#ff4081', // Pink
    up:    '#00bcd4', // Teal
    right: '#ffeb3b'  // Yellow
  };
  window.EDMConstants = { DIRECTIONS, ARROW_COLORS };
})();