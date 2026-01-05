import * as THREE from "three";
import { OrbitControls } from "https://unpkg.com/three@0.153.0/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "https://unpkg.com/three@0.153.0/examples/jsm/loaders/GLTFLoader";
import { DRACOLoader } from "https://unpkg.com/three@0.153.0/examples/jsm/loaders/DRACOLoader.js";
import { TransformControls } from "https://unpkg.com/three@0.153.0/examples/jsm/controls/TransformControls.js";

let clickableObjects = []
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let renderer, scene, container, camera, controls, jsonData, openedMenu = -1;
let selectedBox, selectedBoxHelper;
let transformControls;
let selectedObject = null;
let intersectedObject = null;
let canSelect = true;
let currentTransformMode = 0;
let isDown = false;
let isDragging = false;
let roomEnvironment = null; // Store room environment group
let furnitureObjects = []; // Track all furniture for reset functionality
let currentRoomSize = 8; // Default medium room
let gridEnabled = true; // Grid snapping enabled by default
let gridHelper = null; // Grid visualization helper
let roomLayout = 'medium'; // Current room layout

const transformModes = ["translate", "rotate", "scale"];

// Room layout configurations
const roomLayouts = {
  small: { size: 6, name: "Small Room" },
  medium: { size: 8, name: "Medium Room" },
  large: { size: 10, name: "Large Room" }
};

const loader = new GLTFLoader();
const dracoLoader = new DRACOLoader();

function onPointerMove( event ) {
	// calculate pointer position in normalized device coordinates
	// (-1 to +1) for both components
	pointer.x = ( event.clientX / window.innerWidth ) * 2 - 1;
	pointer.y = - ( event.clientY / window.innerHeight ) * 2 + 1;
}

//displays the light UI if any is selected
function displayLightUI(){
  if (!selectedObject) return;
  selectedObject.traverse((element)=>{
    if (element.isLight)
    {
      const control = selectedObject.getObjectByName('control')

      //show light slider UI
      const LightUI = document.getElementById("light-adjustments-container")
      LightUI.style.display = "flex"

      const intensityNode = document.getElementById("light-intensity-input")
      intensityNode.value = element.intensity
      
      const newColor = "#" + element.color.getHexString(THREE.SRGBColorSpace)
      const colorNode = document.getElementById("light-color-input")
      
      colorNode.value = newColor

      const intensityText = document.getElementById("light-intensity-text")
      const colorText = document.getElementById("light-color-text")

      intensityText.innerHTML = `Intensity: ${element.intensity}`
      colorText.innerHTML = `color: ${newColor}`

      //detect changes on light input
      function changeIntensity(event,element){
        element.intensity = event.target.value
        intensityText.innerHTML = `Intensity: ${event.target.value}`
      } 

      intensityNode.oninput = (event) => changeIntensity(event,element)

      //detect changes on color input
      function changeColor(event,element){
        element.color = new THREE.Color(event.target.value)
        colorText.innerHTML = `Color: ${event.target.value}`
        control.material.color = new THREE.Color(event.target.value)
      } 
      colorNode.oninput = (event) => changeColor(event,element)
    }
  })
}

//hides light UI
function hideLightUI(){
  const LightUI = document.getElementById("light-adjustments-container")
  LightUI.style.display = "none"
}

//displays furniture customization UI
function displayFurnitureUI(){
  if (!selectedObject || !selectedObject.userData.furnitureType) {
    hideFurnitureUI();
    return;
  }
  
  const furnitureUI = document.getElementById("furniture-customization-container")
  if (furnitureUI) {
    furnitureUI.style.display = "flex"
    updateFurnitureColorOptions()
  }
}

//hides furniture UI
function hideFurnitureUI(){
  const furnitureUI = document.getElementById("furniture-customization-container")
  if (furnitureUI) {
    furnitureUI.style.display = "none"
  }
}

//updates furniture color/material
function changeFurnitureColor(color){
  if (!selectedObject) return;
  
  selectedObject.traverse((child) => {
    if (child.isMesh && child.material) {
      if (child.material.map) {
        // If material has texture, tint it
        child.material.color = new THREE.Color(color);
      } else {
        // If no texture, change color directly
        child.material.color = new THREE.Color(color);
      }
    }
  });
  
  saveToLocalStorage();
}

//replaces furniture with another type
function replaceFurniture(newObjectId){
  if (!selectedObject || !selectedObject.userData.furnitureType) return;
  
  const position = selectedObject.position.clone();
  const rotation = new THREE.Vector3(
    selectedObject.rotation.x,
    selectedObject.rotation.y,
    selectedObject.rotation.z
  );
  const scale = selectedObject.scale.clone();
  
  const newObject = jsonData.objects.find(obj => obj.id === newObjectId);
  if (!newObject) return;
  
  // Remove old object
  const index = clickableObjects.indexOf(selectedObject);
  const furnitureIndex = furnitureObjects.indexOf(selectedObject);
  if (index != -1) {
    clickableObjects.splice(index, 1);
    if (furnitureIndex != -1) {
      furnitureObjects.splice(furnitureIndex, 1);
    }
    scene.remove(selectedObject);
  }
  
  // Add new object at same position
  const newFurnitureIndex = furnitureObjects.length;
  addObject(newObject, position, rotation, scale, true);
  
  // Animate replacement
  setTimeout(() => {
    if (furnitureObjects[newFurnitureIndex]) {
      animateFurnitureReplace(selectedObject, furnitureObjects[newFurnitureIndex]);
    }
  }, 50);
  
  // Play sound
  playSound('click');
}

//updates color options in UI
function updateFurnitureColorOptions(){
  const colorInput = document.getElementById("furniture-color-input");
  const typeSelect = document.getElementById("furniture-type-select");
  
  if (colorInput && selectedObject) {
    // Get current color from first mesh
    selectedObject.traverse((child) => {
      if (child.isMesh && child.material) {
        const hexColor = "#" + child.material.color.getHexString();
        colorInput.value = hexColor;
        return;
      }
    });
  }
  
  if (typeSelect && selectedObject && selectedObject.userData.furnitureType !== undefined) {
    typeSelect.value = selectedObject.userData.furnitureType;
  }
}

//resets room layout (removes all furniture)
function resetRoomLayout(){
  // Remove all furniture
  furnitureObjects.forEach(furniture => {
    const index = clickableObjects.indexOf(furniture);
    if (index != -1) {
      clickableObjects.splice(index, 1);
    }
    scene.remove(furniture);
  });
  
  furnitureObjects = [];
  selectedObject = null;
  transformControls.detach();
  selectedBox.setFromCenterAndSize(new THREE.Vector3(0,0,0), new THREE.Vector3(0,0,0));
  hideLightUI();
  hideFurnitureUI();
  
  // Clear localStorage
  localStorage.removeItem('livingRoomDesign');
}

//saves current design to localStorage
function saveToLocalStorage(){
  const designData = {
    furniture: furnitureObjects.map(furniture => ({
      type: furniture.userData.furnitureType,
      position: [furniture.position.x, furniture.position.y, furniture.position.z],
      rotation: [furniture.rotation.x, furniture.rotation.y, furniture.rotation.z],
      scale: [furniture.scale.x, furniture.scale.y, furniture.scale.z],
      color: furniture.children[0]?.traverse ? (() => {
        let color = "#ffffff";
        furniture.children[0].traverse((child) => {
          if (child.isMesh && child.material) {
            color = "#" + child.material.color.getHexString();
            return;
          }
        });
        return color;
      })() : "#ffffff"
    }))
  };
  
  localStorage.setItem('livingRoomDesign', JSON.stringify(designData));
}

//loads design from localStorage
function loadFromLocalStorage(){
  const savedData = localStorage.getItem('livingRoomDesign');
  if (!savedData) return false;
  
  try {
    const designData = JSON.parse(savedData);
    
    designData.furniture.forEach((furnitureData, index) => {
      const object = jsonData.objects.find(obj => obj.id === furnitureData.type);
      if (object) {
        const position = new THREE.Vector3(
          furnitureData.position[0],
          furnitureData.position[1],
          furnitureData.position[2]
        );
        const rotation = new THREE.Vector3(
          furnitureData.rotation[0],
          furnitureData.rotation[1],
          furnitureData.rotation[2]
        );
        const scale = new THREE.Vector3(
          furnitureData.scale[0],
          furnitureData.scale[1],
          furnitureData.scale[2]
        );
        
        // Store furniture index and color for later application
        const furnitureIndex = furnitureObjects.length;
        addObject(object, position, rotation, scale, false);
        
        // Apply saved color after model loads (increased delay for reliability)
        setTimeout(() => {
          if (furnitureObjects[furnitureIndex] && furnitureData.color) {
            const furniture = furnitureObjects[furnitureIndex];
            furniture.traverse((child) => {
              if (child.isMesh && child.material) {
                if (child.material.map) {
                  child.material.color = new THREE.Color(furnitureData.color);
                } else {
                  child.material.color = new THREE.Color(furnitureData.color);
                }
              }
            });
          }
        }, 200 + (index * 50)); // Stagger delays to avoid conflicts
      }
    });
    
    return true;
  } catch (e) {
    console.error("Error loading from localStorage:", e);
    return false;
  }
}

//handle mouse click on objects and outside of it
//for selection and de-selection
function mouseClickOnObject(event){

  if (isDragging) return;

  //click on object. Only if it is selectable
  if (!canSelect) return;
  if (event.button != 0) return;
  if (event.target.localName != "canvas") return;

  if (intersectedObject) {
    if (selectedObject) {
      transformControls.detach();
    }
      

    transformControls.attach(intersectedObject)
    selectedObject = intersectedObject

    selectedBox.setFromObject(selectedObject, true);

    //hides the light UI and only displays it again if a light is selected
    hideLightUI()
    hideFurnitureUI()
    displayLightUI()
    displayFurnitureUI()
  }
  //unselect object
  else
  {
    transformControls.detach(selectedObject)
    selectedObject = null
    selectedBox.setFromCenterAndSize(new THREE.Vector3(0,0,0), new THREE.Vector3(0,0,0));
    hideLightUI()
    hideFurnitureUI()
  }
}

//deletes the selected object
function deleteSelectedObject(){
  if (selectedObject)
  {
    const index = clickableObjects.indexOf(selectedObject)
    const furnitureIndex = furnitureObjects.indexOf(selectedObject)
    
    //for safety
    if (index != -1)
    {
      clickableObjects.splice(index, 1)
      if (furnitureIndex != -1) {
        furnitureObjects.splice(furnitureIndex, 1)
      }
      transformControls.detach()
      scene.remove(selectedObject)
      selectedObject = null

      //hides light UI provided a light is deleted
      hideLightUI()
      hideFurnitureUI()
      
      // Play sound
      playSound('delete');
      
      // Save to localStorage
      saveToLocalStorage();
    }
  }
}

//handles all key events
function handleKeys(event){
  switch (event.key.toLowerCase()) {
    case 'q':
      changeTransformMode(0)
      break;
    case 'w':
      changeTransformMode(1)
      break;
    case 'e':
      changeTransformMode(2)
      break;
    case 'delete':
      deleteSelectedObject()
      break;
    case 'l':
      addLight(new THREE.Vector3(0,1,0))
      break;
    default:
      break;
  }
}

//initializes the UI transform buttons
function initTransformModes(){
  const transformModeElements = document.getElementById('mode-buttons-container')
  const tranformModeChildren = transformModeElements.getElementsByClassName('mode-btn')

  tranformModeChildren[0].classList.add('control-selected')

  for (let i = 0; i < tranformModeChildren.length; i++) {
    tranformModeChildren[i].onclick = () =>{
      changeTransformMode(i)
      transformControls.attach(selectedObject.object)
    }
  }
}

//closes object menu
function closeMenu(){
  if (openedMenu == -1) return;
  const menu = document.getElementById('menu-container')
  menu.style.display = "none"

  const categoryPalette = document.getElementById('category-palette')
  const categoryChildren = categoryPalette.childNodes

  categoryChildren[openedMenu].classList.remove('selected-category')
  openedMenu = -1;
}

//opens object menu
function openMenu(category){
  const categoryPalette = document.getElementById('category-palette')
  const categoryChildren = categoryPalette.childNodes

  if (openedMenu != -1)
    categoryChildren[openedMenu].classList.remove('selected-category')
  openedMenu = category.id
  categoryChildren[openedMenu].classList.add('selected-category')

  const menu = document.getElementById('menu-container')
  menu.style.display = "flex"

  const header = document.getElementById('menu-header')

  const title = document.getElementById('menu-title')
  title.innerText = category.name

  const closeBtn = document.getElementById('menu-close-btn')
  closeBtn.onclick = () => closeMenu()

  const contents = document.getElementById('menu-contents')
  contents.innerHTML = ""

  //filter objects based on the category
  jsonData.objects.filter((element)=>{
    return category.objects.includes(element.id)
  })
  //creates an object UI for each of them
  .map((element)=>{
    const newObject = document.createElement('article')
    const newObjectTitle = document.createElement('p')
    const newObjectImage = document.createElement('img')

    newObject.classList.add("object-container")
    newObject.onclick = () => addObject(element)

    newObjectTitle.innerText = element.name
    newObjectTitle.classList.add("object-title")

    newObjectImage.src = `./assets/images/furniture/${element.path}.jpg`
    newObjectImage.classList.add("object-image")

    newObject.appendChild(newObjectTitle)
    newObject.appendChild(newObjectImage)
    
    //appends a new object to the menu
    contents.appendChild(newObject)
  })
}

//Querys the object and initializes the categoty UI
function createUI(){
  const categories = document.getElementById('category-palette');

  // load the categories from JSON and populates the UI
  jsonData.categories.map((el, id)=>{
    const category = document.createElement('div');
    category.classList.add('category')
    category.onclick = () => openMenu(el, id);

    const text = document.createElement('h3');
    text.classList.add('category-text')
    text.innerHTML = el.name

    const node = document.createElement('img');
    node.classList.add('category-img');
    node.src = el.thumb;

    categories.appendChild(category)
    
    category.appendChild(text);
    category.appendChild(node);
  })
  categories.style.display = "flex";
}

//adds an object into a position
function addObject(object, 
                   position = new THREE.Vector3(0,0,0), 
                   rotation = new THREE.Vector3(0,0,0), 
                   scale = new THREE.Vector3(1,1,1),
                   select = true
                   ){
  const modelPath = `./assets/models/furniture/${object.path}.glb`

  loader.load(modelPath, (gltf)=>{
    const model = gltf.scene;
    selectedObject = model

    model.traverse(function(object){
      if (object.isMesh)
      {
        object.castShadow = true
        object.receiveShadow = true
        // Store original material for color customization
        if (!object.userData.originalMaterial) {
          object.userData.originalMaterial = object.material.clone();
        }
      }
    })

    //all objects belong to a group so we can transform it as a whole
    const group = new THREE.Group()
    // Apply grid snapping to position
    const snappedPosition = snapToGrid(position);
    group.position.copy(snappedPosition)

    group.rotation.setFromVector3(rotation)
    group.scale.copy(scale)

    group.add(model)
    group.name = 'group'
    group.userData.furnitureType = object.id; // Store furniture type for replacement

    clickableObjects.push(group)
    furnitureObjects.push(group); // Track for reset functionality
    scene.add( group );
    selectedBox.setFromObject(group, true);

    if (transformControls && select)
    {
      transformControls.attach(group)
      selectedObject = group
      displayFurnitureUI()
    }
    
    // Animate furniture appearance
    animateFurnitureAdd(group);
    
    // Play sound
    playSound('add');
    
    // Save to localStorage
    saveToLocalStorage();
  })

  //closes the menu if it is open
    closeMenu()
}

//adds a light into a position
function addLight(position = new THREE.Vector3(0,1,0), intensity= 1, color = "#ffffff", select = true){
    //group to control the light
    const lightControlGroup = new THREE.Group()
    lightControlGroup.position.copy(position);
  
    //mesh to represent the light. Will be a simple wireframe
    const lightControlGeometry = new THREE.SphereGeometry(0.15,2,2);
    const lightControlMaterial = new THREE.MeshBasicMaterial({wireframe: true, color: new THREE.Color(color), wireframeLinewidth: 5});
    const light01ControlMesh = new THREE.Mesh(lightControlGeometry, lightControlMaterial);
    light01ControlMesh.name = "control"
    
    //the point light itself. It will be accessed to control its intensity
    const light01 = new THREE.PointLight(color, intensity, 500, 50);
    light01.castShadow = true;
    light01.shadow.bias = -0.0001

    light01.name = "light"
    
    //adds the mesh and the light
    lightControlGroup.add(light01);
    lightControlGroup.add(light01ControlMesh)

    lightControlGroup.name = 'group'
    clickableObjects.push(lightControlGroup)

    scene.add( lightControlGroup );

    //selects last clicked light
    if (transformControls && select)
    {
      transformControls.attach(lightControlGroup)
      selectedObject = lightControlGroup
      displayLightUI()
    }
}

//creates living room environment (floor, walls, ceiling)
function createLivingRoomEnvironment(roomSize = currentRoomSize){
  currentRoomSize = roomSize;
  const wallHeight = 3;
  const floorThickness = 0.1;
  
  // Remove existing room if any
  if (roomEnvironment) {
    scene.remove(roomEnvironment);
  }
  
  // Create room group
  roomEnvironment = new THREE.Group();
  roomEnvironment.name = 'roomEnvironment';
  
  // Floor
  const floorGeometry = new THREE.PlaneGeometry(roomSize, roomSize);
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0xd4a574, // Light brown/beige
    roughness: 0.8,
    metalness: 0.1
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  roomEnvironment.add(floor);
  
  // Walls
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0xf5f5dc, // Beige
    roughness: 0.7,
    metalness: 0.0
  });
  
  // Back wall
  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(roomSize, wallHeight),
    wallMaterial
  );
  backWall.position.set(0, wallHeight / 2, -roomSize / 2);
  backWall.receiveShadow = true;
  roomEnvironment.add(backWall);
  
  // Left wall
  const leftWall = new THREE.Mesh(
    new THREE.PlaneGeometry(roomSize, wallHeight),
    wallMaterial
  );
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-roomSize / 2, wallHeight / 2, 0);
  leftWall.receiveShadow = true;
  roomEnvironment.add(leftWall);
  
  // Right wall
  const rightWall = new THREE.Mesh(
    new THREE.PlaneGeometry(roomSize, wallHeight),
    wallMaterial
  );
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(roomSize / 2, wallHeight / 2, 0);
  rightWall.receiveShadow = true;
  roomEnvironment.add(rightWall);
  
  // Ceiling
  const ceilingGeometry = new THREE.PlaneGeometry(roomSize, roomSize);
  const ceilingMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, // White
    roughness: 0.9,
    metalness: 0.0
  });
  const ceiling = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = wallHeight;
  roomEnvironment.add(ceiling);
  
  scene.add(roomEnvironment);
  
  // Create grid helper for snapping
  createGridHelper(roomSize);
}

//creates grid helper for visual feedback and snapping
function createGridHelper(roomSize){
  if (gridHelper) {
    scene.remove(gridHelper);
  }
  
  if (gridEnabled) {
    const gridSize = roomSize;
    const divisions = 20;
    gridHelper = new THREE.GridHelper(gridSize, divisions, 0x888888, 0xcccccc);
    gridHelper.position.y = 0.01; // Slightly above floor
    scene.add(gridHelper);
  }
}

//snaps position to grid
function snapToGrid(position, gridSize = 0.5){
  if (!gridEnabled) return position;
  
  return new THREE.Vector3(
    Math.round(position.x / gridSize) * gridSize,
    position.y, // Don't snap Y axis
    Math.round(position.z / gridSize) * gridSize
  );
}

//plays sound feedback (using Web Audio API)
function playSound(type = 'click'){
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    switch(type){
      case 'click':
        oscillator.frequency.value = 800;
        gainNode.gain.value = 0.1;
        oscillator.type = 'sine';
        break;
      case 'add':
        oscillator.frequency.value = 600;
        gainNode.gain.value = 0.15;
        oscillator.type = 'sine';
        break;
      case 'delete':
        oscillator.frequency.value = 400;
        gainNode.gain.value = 0.1;
        oscillator.type = 'sawtooth';
        break;
      case 'snap':
        oscillator.frequency.value = 1000;
        gainNode.gain.value = 0.05;
        oscillator.type = 'sine';
        break;
    }
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.1);
    } catch(e) {
      // Audio not supported, continue silently
    }
}

//animates furniture when adding
function animateFurnitureAdd(furniture){
  if (!furniture) return;
  
  // Scale animation
  const originalScale = furniture.scale.clone();
  furniture.scale.set(0, 0, 0);
  
  const duration = 300; // milliseconds
  const startTime = Date.now();
  
  function animate(){
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    // Easing function (ease-out)
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    
    furniture.scale.lerpVectors(
      new THREE.Vector3(0, 0, 0),
      originalScale,
      easeProgress
    );
    
    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      furniture.scale.copy(originalScale);
    }
  }
  
  animate();
}

//animates furniture when replacing
function animateFurnitureReplace(oldFurniture, newFurniture){
  if (!oldFurniture || !newFurniture) return;
  
  // Fade out old, fade in new
  const duration = 200;
  const startTime = Date.now();
  
  // Old furniture fade out
  oldFurniture.traverse((child) => {
    if (child.isMesh && child.material) {
      const originalOpacity = child.material.opacity !== undefined ? child.material.opacity : 1;
      child.material.transparent = true;
      
      function fadeOut(){
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        child.material.opacity = originalOpacity * (1 - progress);
        
        if (progress < 1) {
          requestAnimationFrame(fadeOut);
        }
      }
      fadeOut();
    }
  });
  
  // New furniture fade in
  newFurniture.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material.transparent = true;
      child.material.opacity = 0;
      
      function fadeIn(){
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        child.material.opacity = progress;
        
        if (progress < 1) {
          requestAnimationFrame(fadeIn);
        } else {
          child.material.transparent = false;
        }
      }
      fadeIn();
    }
  });
}

//sets up proper lighting
function setupLighting(){
  // Ambient light for overall illumination
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambientLight);
  
  // Directional light (simulating sunlight through window)
  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
  directionalLight.position.set(5, 5, 5);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  directionalLight.shadow.camera.near = 0.5;
  directionalLight.shadow.camera.far = 50;
  directionalLight.shadow.camera.left = -10;
  directionalLight.shadow.camera.right = 10;
  directionalLight.shadow.camera.top = 10;
  directionalLight.shadow.camera.bottom = -10;
  scene.add(directionalLight);
  
  // Point light for additional room lighting
  const pointLight = new THREE.PointLight(0xffffff, 0.5, 100);
  pointLight.position.set(0, 2.5, 0);
  pointLight.castShadow = true;
  scene.add(pointLight);
}

//Initialize the UI buttons
function initButtons(){
  const addLightBtn = document.getElementById('add-light-btn')
  const deleteObjectBtn = document.getElementById('delete-obj-btn')
  const resetBtn = document.getElementById('reset-room-btn')
  const gridToggleBtn = document.getElementById('grid-toggle-btn')

  addLightBtn.onclick = () =>{
    addLight()
    playSound('add');
  }

  deleteObjectBtn.onclick = () =>{
   deleteSelectedObject();
  }
  
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (confirm("Are you sure you want to reset the room layout? This will remove all furniture.")) {
        resetRoomLayout();
      }
    }
  }
  
  // Grid toggle button
  if (gridToggleBtn) {
    gridToggleBtn.onclick = () => {
      gridEnabled = !gridEnabled;
      gridToggleBtn.textContent = gridEnabled ? 'Grid: ON' : 'Grid: OFF';
      gridToggleBtn.classList.toggle('active', gridEnabled);
      
      // Update transform controls snapping
      transformControls.setTranslationSnap(gridEnabled ? 0.5 : 0.05);
      
      // Update grid visualization
      createGridHelper(currentRoomSize);
      
      playSound('click');
    };
    gridToggleBtn.classList.toggle('active', gridEnabled);
  }
  
  // Initialize furniture color picker
  const furnitureColorInput = document.getElementById("furniture-color-input");
  if (furnitureColorInput) {
    furnitureColorInput.onchange = (event) => {
      changeFurnitureColor(event.target.value);
      playSound('click');
    };
  }
  
  // Initialize furniture type selector (will be populated when jsonData loads)
  initFurnitureTypeSelector();
}

//initializes splash screen and layout selection
function initSplashScreen(){
  const splashScreen = document.getElementById('splash-screen');
  if (!splashScreen) {
    setTimeout(initSplashScreen, 100);
    return;
  }
  
  const layoutCards = document.querySelectorAll('.layout-card');
  
  if (layoutCards.length === 0) {
    setTimeout(initSplashScreen, 100);
    return;
  }
  
  layoutCards.forEach((card) => {
    const layout = card.getAttribute('data-layout');
    
    // Remove any existing listeners
    const newCard = card.cloneNode(true);
    card.parentNode.replaceChild(newCard, card);
    
    // Add click listener
    const layoutValue = layout;
    newCard.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      
      if (layoutValue && typeof selectRoomLayout === 'function') {
        selectRoomLayout(layoutValue);
      }
    }, false);
    
    // Add hover effect
    newCard.style.cursor = 'pointer';
    newCard.style.userSelect = 'none';
  });
}

//handles room layout selection
function selectRoomLayout(layout){
  if (!roomLayouts[layout]) {
    console.error('Invalid layout:', layout);
    return false;
  }
  
  roomLayout = layout;
  const roomConfig = roomLayouts[layout];
  currentRoomSize = roomConfig.size;
  
  // Save layout preference
  localStorage.setItem('roomLayout', layout);
  
  // Hide splash screen with animation
  const splashScreen = document.getElementById('splash-screen');
  if (!splashScreen) {
    start();
    return true;
  }
  
  splashScreen.classList.add('hidden');
  
  // Play sound
  try {
    playSound('add');
  } catch(e) {
    // Sound not supported, continue silently
  }
  
  // Initialize the 3D scene
  setTimeout(() => {
    splashScreen.style.display = 'none';
    start();
  }, 500);
  
  return true;
}

//initializes furniture type selector dropdown
function initFurnitureTypeSelector(){
  const furnitureTypeSelect = document.getElementById("furniture-type-select");
  if (furnitureTypeSelect && jsonData) {
    // Clear existing options except the first one
    while (furnitureTypeSelect.children.length > 1) {
      furnitureTypeSelect.removeChild(furnitureTypeSelect.lastChild);
    }
    
    // Populate selector with furniture options
    jsonData.objects.forEach(obj => {
      const option = document.createElement('option');
      option.value = obj.id;
      option.textContent = obj.name;
      furnitureTypeSelect.appendChild(option);
    });
    
    furnitureTypeSelect.onchange = (event) => {
      const newTypeId = parseInt(event.target.value);
      if (newTypeId !== -1 && selectedObject) {
        replaceFurniture(newTypeId);
      }
    };
  }
}

//handles transform modes: move, rotate and scale
function changeTransformMode(modeID){
  const transformModeElements = document.getElementById('mode-buttons-container')
  const tranformModeChildren = transformModeElements.getElementsByClassName('mode-btn')

  tranformModeChildren[currentTransformMode].classList.remove('control-selected')

  currentTransformMode = modeID
  transformControls.setMode(transformModes[currentTransformMode])
  tranformModeChildren[currentTransformMode].classList.add('control-selected')
}


window.addEventListener('mouseup', mouseClickOnObject)

window.addEventListener('mousemove', onPointerMove );

window.addEventListener('keydown', handleKeys );

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSplashScreen);
} else {
  initSplashScreen();
}

// Also try on window load as backup
window.addEventListener("load", function () {
  const cards = document.querySelectorAll('.layout-card');
  if (cards.length > 0 && !cards[0].onclick) {
    initSplashScreen();
  }
});

async function start() {
  // Hide splash screen if still visible
  const splashScreen = document.getElementById('splash-screen');
  if (splashScreen) {
    splashScreen.style.display = 'none';
  }

  initTransformModes()
  initButtons()

  renderer = new THREE.WebGLRenderer({ antialias: true });
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf0f0f0); // Light gray background

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container = document.querySelector("#threejsContainer");
  container.appendChild(renderer.domElement);

  camera = new THREE.PerspectiveCamera( 60, window.innerWidth / window.innerHeight, 0.1, 1000 );
  camera.position.set(4, 3, 3);

  // Create living room environment with selected size
  createLivingRoomEnvironment(currentRoomSize);
  
  // Setup proper lighting
  setupLighting();

  //setup of helper that appears over selected objects (improved visual feedback)
  selectedBox = new THREE.Box3();
  selectedBox.setFromCenterAndSize(new THREE.Vector3(0,0,0), new THREE.Vector3(0,0,0));
  selectedBoxHelper = new THREE.Box3Helper(selectedBox, 0x00ff00); // Green for better visibility
  selectedBoxHelper.material.linewidth = 3;
  scene.add(selectedBoxHelper);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI / 2;
  controls.target.set(0, 0.5, 0)


  dracoLoader.setDecoderPath( "https://www.gstatic.com/draco/versioned/decoders/1.5.6/" );
  loader.setDRACOLoader(dracoLoader);

  //setting tranform controls
  transformControls = new TransformControls(camera,  renderer.domElement);
  transformControls.addEventListener( 'dragging-changed', function ( event ) {
    controls.enabled = ! event.value;
    canSelect = !event.value;
  });

  // Grid snapping for translation
  transformControls.setTranslationSnap( gridEnabled ? 0.5 : 0.05 );
  transformControls.setRotationSnap( THREE.MathUtils.degToRad( 15 ) );
  transformControls.setScaleSnap( 0.1 );
  
  // Listen to transform changes for grid snapping
  transformControls.addEventListener('objectChange', () => {
    if (selectedObject && gridEnabled && currentTransformMode === 0) {
      const snappedPos = snapToGrid(selectedObject.position);
      if (!selectedObject.position.equals(snappedPos)) {
        selectedObject.position.copy(snappedPos);
        playSound('snap');
      }
    }
  });

  scene.add(transformControls)

  // load main json file with all the app parameters and data
  // Add cache-busting parameter to ensure fresh data
  fetch("./js/params.json?v=" + Date.now())
    .then(res => {
      if (!res.ok) {
        throw new Error('Failed to load params.json');
      }
      return res.json();
    })
    .then(data => {
        jsonData = data;

        // once the params JSON is fully loaded, let's create the UI
        createUI();
        
        // Initialize furniture type selector now that jsonData is available
        initFurnitureTypeSelector();

        // Try to load from localStorage first, otherwise start with empty room
        const loaded = loadFromLocalStorage();
        if (!loaded) {
          // Start with empty room - user can add furniture from UI
        }
        animate();

  })
  

  function animate() {
    controls.update();
    raycaster.setFromCamera( pointer, camera );
    const intersects = raycaster.intersectObjects(clickableObjects);

    if (intersects.length)
      {
        let childObject = intersects[0].object
        
        if (childObject)
        {
          while (childObject?.parent?.name != 'group') {
            childObject = childObject.parent
          }
  
          if (childObject.parent)
            childObject = childObject.parent
          intersectedObject = childObject
        }

      }
    else {
      intersectedObject = null;
    }
      
    if (selectedObject) selectedBox.setFromObject(selectedObject, true);

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
}

window.addEventListener("resize", onWindowResize);


//prevent the user from selecting objects when dragging the camera/orbitControls
document.onmousedown = function() {
  isDown = true;
};

document.onmouseup = function() {
  isDown = false;
};

document.onmousemove = function() {
  if (!isDown) {
    isDragging = false;
    return;
  };
  isDragging = true;
};

