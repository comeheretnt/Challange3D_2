# 3D Living Room Design App

A web-based 3D living room design application built with Three.js that allows users to design and customize their living room space in real-time.

## Features

### 3D Living Room Environment
Start with a blank canvas - the application begins with an empty room where you can design your perfect living space. The 3D environment includes:

- **Complete Room Structure**: Fully rendered living room with floor, walls, and ceiling
- **Multiple Room Sizes**: Choose from Small (6x6m), Medium (8x8m), or Large (10x10m) room layouts
- **Realistic Lighting**: 
  - Ambient light for overall illumination
  - Directional light simulating natural sunlight
  - Point light for additional room lighting
- **Professional Materials**: Properly applied materials with realistic properties (roughness, metalness)
- **Intuitive Camera Controls**: 
  - Orbit around the scene with mouse drag
  - Zoom in/out with scroll wheel
  - Pan the camera with right-click drag
- **Proper Scaling**: All objects are correctly scaled and proportioned for realistic room design

### Furniture Collection
Choose from three main furniture categories, each with multiple style options:

- **Sofas**: Multiple sofa models (Couch 01, 02, 03)
- **Tables**: Various table styles (Table 01-04, Small Table)
- **Chairs**: Different chair models (Chair 01-03, Arm Chair 01-03)

### Interactive Design Tools
Full control over your furniture placement and customization:

- **Easy Selection**: Click on any furniture item to select it
- **Drag & Drop**: Move furniture anywhere in the room using intuitive transform controls
- **Color Customization**: Change furniture colors in real-time with the color picker
- **Furniture Replacement**: Swap furniture types while maintaining position and scale
- **Grid Snapping**: Toggle grid alignment for precise furniture placement
- **Transform Modes**: Translate, rotate, or scale furniture with dedicated controls

### User Interface
Clean and intuitive interface designed for ease of use:

- **Category Palette**: Left sidebar for quick furniture category access
- **Furniture Menu**: Grid view showing all available furniture with thumbnails
- **Customization Panel**: Right-side panel for color and furniture type selection
- **Visual Feedback**: 
  - Green bounding box highlights selected furniture
  - Hover effects on all interactive elements
  - Smooth animations when adding or replacing furniture
- **Sound Feedback**: Audio cues for all interactions (clicks, adds, deletes, snaps)

### Design Management
Manage your designs effortlessly:

- **Add/Remove Furniture**: Easily add new items or delete unwanted ones
- **Reset Room**: Clear all furniture with a single click (with confirmation)
- **Auto-Save**: Design state automatically saved to localStorage
- **Auto-Load**: Previous design automatically restored on page reload

## Setup and Run Instructions

### Prerequisites
- A modern web browser (Chrome, Firefox, Edge, Safari)
- A local web server (required for loading GLB models and assets)

### Installation

1. **Clone or download the project** to your local machine

2. **Start a local web server** (choose one method):

   **Option A: Using Python**
   ```bash
   # Python 3
   python -m http.server 8000
   
   # Python 2
   python -m SimpleHTTPServer 8000
   ```

   **Option B: Using Node.js (http-server)**
   ```bash
   npm install -g http-server
   http-server -p 8000
   ```

   **Option C: Using VS Code Live Server**
   - Install the "Live Server" extension
   - Right-click on `index.html` and select "Open with Live Server"

3. **Open your browser** and navigate to:
   ```
   http://localhost:8000/
   ```

4. **Select Room Layout**: On first load, you'll see a splash screen where you can choose:
   - Small Room (6x6m)
   - Medium Room (8x8m) 
   - Large Room (10x10m)
   
   Your selection is saved and will be used automatically on next visit.

### File Structure
```
.
├── index.html          # Main HTML file
├── css/
│   └── styles.css     # Styling
├── js/
│   ├── main.js         # Main application logic
│   └── params.json     # Furniture data and categories
├── assets/
│   ├── models/
│   │   └── furniture/  # GLB 3D models (Sofa, Table, Chair only)
│   ├── images/
│   │   └── furniture/  # Furniture thumbnails
│   └── ui/             # UI icons
└── README.md           # This file
```

## Controls and Interaction Guide

### Camera Controls
- **Left Mouse Button + Drag**: Orbit around the scene
- **Right Mouse Button + Drag**: Pan the camera
- **Scroll Wheel**: Zoom in/out
- **Touch Gestures** (mobile): Pinch to zoom, drag to orbit

### Furniture Interaction

1. **Adding Furniture**:
   - Click on a category in the left palette
   - Select a furniture item from the menu
   - The furniture will appear at the center of the room
   - Use transform controls to position it

2. **Selecting Furniture**:
   - Click on any furniture item in the 3D scene
   - Selected furniture will show a green bounding box
   - Customization panel will appear on the right

3. **Moving Furniture**:
   - Select furniture
   - Use the translate mode (default) - click and drag the arrows
   - Or use keyboard shortcuts: `Q` (translate), `W` (rotate), `E` (scale)

4. **Changing Furniture Color**:
   - Select a furniture item
   - Use the color picker in the customization panel
   - Color updates instantly

5. **Replacing Furniture**:
   - Select a furniture item
   - Choose a different type from the dropdown in the customization panel
   - The new furniture will replace the old one at the same position

6. **Deleting Furniture**:
   - Select the furniture item
   - Click the delete button (trash icon) or press `Delete` key
   - Confirm deletion

7. **Resetting Room**:
   - Click the "Reset" button in the bottom-left
   - Confirm to remove all furniture
   - Room returns to empty state

### Keyboard Shortcuts
- `Q`: Switch to Translate mode
- `W`: Switch to Rotate mode
- `E`: Switch to Scale mode
- `Delete`: Delete selected object
- `L`: Add a new light


### Transform Controls
- **Translate Mode**: Move furniture along X, Y, Z axes
- **Rotate Mode**: Rotate furniture around axes
- **Scale Mode**: Resize furniture proportionally
- **Snapping**: Enabled for precise positioning (0.05 units for translation, 15° for rotation)

## Libraries and Assets Used

### JavaScript Libraries
- **Three.js v0.153.0**: Core 3D rendering library
  - `OrbitControls`: Camera navigation
  - `GLTFLoader`: Loading 3D models
  - `DRACOLoader`: Decompressing compressed models
  - `TransformControls`: Interactive object manipulation

### Assets
- **3D Models**: GLB format furniture models (Sofas, Tables, Chairs only)
- **Images**: Furniture thumbnails for UI
- **Icons**: SVG icons for UI controls

### Browser APIs
- **WebGL**: Hardware-accelerated 3D rendering
- **localStorage**: Saving and loading design state
- **Fetch API**: Loading JSON configuration files

## Technical Implementation

### Scene Setup
- **Renderer**: WebGLRenderer with antialiasing and shadow mapping
- **Camera**: PerspectiveCamera (60° FOV)
- **Scene**: Three.js Scene with simple light gray background
- **Shadows**: PCFSoftShadowMap for realistic shadows
- **Initial State**: Empty room - users start with a blank canvas

### Lighting
- **Ambient Light**: 0.4 intensity for base illumination
- **Directional Light**: 0.6 intensity, casts shadows, simulates sunlight
- **Point Light**: 0.5 intensity, positioned at room center

### Room Environment
- **Floor**: 8x8 units, beige material
- **Walls**: 3 units high, beige material
- **Ceiling**: White material
- All surfaces receive shadows for realism

### Furniture System
- Each furniture item is a THREE.Group containing the loaded model
- Furniture tracks its type for replacement functionality
- Materials support color customization while preserving textures
- All furniture casts and receives shadows
- Only three furniture types available: Sofa, Table, and Chair (as per requirements)

## Browser Compatibility

- Chrome/Edge (recommended)
- Firefox
- Safari
- Opera

**Note**: WebGL support is required. Older browsers may not be compatible.

## Performance Notes

- Models are loaded on-demand when added to the scene
- Shadow maps are optimized for performance
- localStorage saves are automatic but lightweight
- Large numbers of furniture items may impact performance

## Bonus Features (Implemented)

 **Multiple Room Layouts**: Choose from three room sizes on startup
- **Small Room**: 6x6 meters - Compact and cozy
- **Medium Room**: 8x8 meters - Comfortable space (default)
- **Large Room**: 10x10 meters - Spacious and elegant

 **Furniture Snapping/Grid Alignment**: 
- Toggle grid snapping on/off with the "Grid" button
- Furniture automatically snaps to 0.5 unit grid when moving
- Visual grid helper shows alignment guides
- Smooth snapping with audio feedback

 **Smooth Animations**:
- Furniture scales in smoothly when added (ease-out animation)
- Fade transitions when replacing furniture
- Smooth camera movements

 **Sound Feedback**:
- Audio feedback for all interactions:
  - Click sounds for UI interactions
  - Add sound when placing furniture
  - Delete sound when removing items
  - Snap sound when furniture aligns to grid
- Uses Web Audio API for cross-browser compatibility

## Troubleshooting

**Models not loading?**
- Ensure you're using a local web server (not file://)
- Check browser console for errors
- Verify all asset paths are correct
- Make sure you're accessing from `http://localhost:8000/` (root directory)

**Room appears empty?**
- This is normal! The application starts with an empty room
- Click on "Living Room Furniture" category to add furniture
- Your previous design will auto-load if saved in localStorage

**Shadows not appearing?**
- Check that shadow maps are enabled in renderer
- Ensure furniture has `castShadow` and `receiveShadow` enabled

**localStorage not working?**
- Check browser settings (some browsers block localStorage)
- Try clearing browser cache
- Check browser console for errors



