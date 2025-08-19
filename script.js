// Configuración global
const API_BASE_URL = 'https://pokeapi.co/api/v2';
const ALL_POKEMON_URL = 'https://pokeapi.co/api/v2/pokemon?limit=905';
const CACHE_KEY = 'pokemon_cache';
const POKEMON_PER_PAGE = 10; 

// Variables de estado
let allPokemonData = []; // Para guardar todos los Pokémon
let filteredPokemon = []; // Para la lista filtrada
let currentPage = 1;
let totalPokemonCount = 0;
let activeFilters = {
    search: '',
    types: new Set(),
    generation: null,
    sort: 'id'
};

// Referencias a elementos del DOM
const pokemonGrid = document.getElementById('pokemonGrid');
pokemonGrid.className = 'grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 px-4';
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const pageInfo = document.getElementById('pageInfo');
const loading = document.getElementById('loading');
const emptyState = document.getElementById('emptyState');
const pokemonModal = document.getElementById('pokemonModal');
const modalTitle = document.getElementById('modalTitle');
const modalContent = document.getElementById('modalContent');
const closeModal = document.getElementById('closeModal');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebar = document.getElementById('sidebar');
sidebar.className = 'w-72 bg-white shadow-lg p-4 space-y-5 fixed inset-y-0 left-0 -translate-x-full md:translate-x-0 md:relative z-40 transition-transform md:overflow-visible overflow-y-auto md:h-auto h-screen';
const overlay = document.getElementById('overlay');
const searchInput = document.getElementById('search');
const typeFiltersContainer = document.getElementById('typeFilters');
const generationFilter = document.getElementById('generationFilter');
const sortFilter = document.getElementById('sortFilter');
const resetFiltersBtn = document.getElementById('resetFilters');
const statTotal = document.getElementById('statTotal');
const statFiltered = document.getElementById('statFiltered');
const activeFiltersContainer = document.getElementById('activeFilters');

// Rangos de ID por generación
const generations = {
    1: { start: 1, end: 151, name: 'Kanto' },
    2: { start: 152, end: 251, name: 'Johto' },
    3: { start: 252, end: 386, name: 'Hoenn' },
    4: { start: 387, end: 493, name: 'Sinnoh' },
    5: { start: 494, end: 649, name: 'Unova' },
    6: { start: 650, end: 721, name: 'Kalos' },
    7: { start: 722, end: 809, name: 'Alola' },
    8: { start: 810, end: 905, name: 'Galar' },
    9: { start: 906, end: 1025, name: 'Paldea' },
};
const allTypes = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];

// Inicializar la aplicación
document.addEventListener('DOMContentLoaded', function() {
    fetchAllPokemon();
    setupEventListeners();
    setupFilters();
});

// Función para obtener todos los Pokémon (para filtrar sin paginación de la API)
async function fetchAllPokemon() {
    try {
        showLoading(true);
        const response = await fetch(ALL_POKEMON_URL);
        const data = await response.json();
        totalPokemonCount = data.count;
        const pokemonPromises = data.results.map(p => fetchPokemonDetails(p.url));
        allPokemonData = (await Promise.all(pokemonPromises)).filter(p => p !== null);
        updateStats();
        applyFiltersAndRender();
    } catch (error) {
        console.error('Error al cargar la lista completa de Pokémon:', error);
        showError('Error al cargar todos los datos. Por favor, recarga la página.');
    } finally {
        showLoading(false);
    }
}

// Función para aplicar todos los filtros y renderizar el resultado
function applyFiltersAndRender() {
    let tempPokemon = [...allPokemonData];

    // 1. Filtrar por búsqueda
    if (activeFilters.search) {
        const searchTerm = activeFilters.search.toLowerCase();
        tempPokemon = tempPokemon.filter(pokemon =>
            pokemon.name.includes(searchTerm) || pokemon.id.toString().includes(searchTerm)
        );
    }

    // 2. Filtrar por tipo
    if (activeFilters.types.size > 0) {
        tempPokemon = tempPokemon.filter(pokemon =>
            Array.from(activeFilters.types).every(type =>
                pokemon.types.map(t => t.type.name).includes(type)
            )
        );
    }

    // 3. Filtrar por generación
    if (activeFilters.generation) {
        const gen = generations[activeFilters.generation];
        tempPokemon = tempPokemon.filter(pokemon => {
            const id = pokemon.id;
            return id >= gen.start && id <= gen.end;
        });
    }

    // 4. Ordenar
    if (activeFilters.sort) {
        switch (activeFilters.sort) {
            case 'name':
                tempPokemon.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'height':
                tempPokemon.sort((a, b) => a.height - b.height);
                break;
            case 'weight':
                tempPokemon.sort((a, b) => a.weight - b.weight);
                break;
            case 'id':
            default:
                tempPokemon.sort((a, b) => a.id - b.id);
                break;
        }
    }

    filteredPokemon = tempPokemon;
    currentPage = 1;
    displayPokemonGrid();
    updatePaginationControls();
    updateStats();
    updateActiveFiltersBadges();
}

// Función para mostrar la lista de Pokémon en el grid
function displayPokemonGrid() {
    pokemonGrid.innerHTML = '';
    showLoading(true);

    const startIndex = (currentPage - 1) * POKEMON_PER_PAGE;
    const endIndex = startIndex + POKEMON_PER_PAGE;
    const pokemonToDisplay = filteredPokemon.slice(startIndex, endIndex);

    if (pokemonToDisplay.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        pokemonToDisplay.forEach(pokemon => {
            const card = renderPokemonCard(pokemon);
            pokemonGrid.appendChild(card);
        });
    }

    showLoading(false);
}

// Función para crear una tarjeta de Pokémon
// Modificar renderPokemonCard para mostrar nombres y tipos en español
function renderPokemonCard(pokemon) {
    const card = document.createElement('div');
    card.className = 'bg-white rounded-xl shadow-lg p-4 hover:scale-105 transition-transform duration-300';

    card.innerHTML = `
        <div class="relative">
            <span class="absolute top-1 left-1 text-slate-500 font-semibold">#${String(pokemon.id).padStart(3, '0')}</span>
            <h3 class="text-center text-xl font-bold text-slate-700 mb-4">${pokemon.name_es}</h3>
        </div>
        <div class="w-32 h-32 mx-auto rounded-full flex items-center justify-center mb-4 ${getTypeColor(pokemon.types[0].type.name)}">
            <img src="${pokemon.sprites.other['official-artwork'].front_default}" 
                 alt="${pokemon.name_es}" 
                 class="w-28 h-28 object-contain" />
        </div>
        <div class="flex justify-center gap-2 mb-3">
            ${pokemon.types_es.map(t =>
                `<span class="px-3 py-1 rounded-full text-white text-sm ${getTypeColor(t.type.name)}">${t.type.name}</span>`
            ).join('')}
        </div>
        <div class="grid grid-cols-2 gap-2 text-sm text-slate-600 mb-4">
            <div class="text-center">
                <p class="font-semibold">Altura</p>
                <p>${pokemon.height / 10}m</p>
            </div>
            <div class="text-center">
                <p class="font-semibold">Peso</p>
                <p>${pokemon.weight / 10}kg</p>
            </div>
        </div>
        <button class="w-full py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition"
                onclick="openModal(${pokemon.id})">
            Ver Detalles
        </button>
    `;
    return card;
}

// Función para obtener detalles de un Pokémon específico
async function fetchPokemonDetails(url) {
    try {
        const response = await fetch(url);
        const pokemon = await response.json();

        // Obtener nombre en español
        const speciesResponse = await fetch(`${API_BASE_URL}/pokemon-species/${pokemon.id}`);
        const speciesData = await speciesResponse.json();
        const nameEs = speciesData.names.find(n => n.language.name === "es");
        pokemon.name_es = nameEs ? nameEs.name : pokemon.name;

        // Obtener tipos en español
        pokemon.types_es = await Promise.all(
            pokemon.types.map(async t => {
                const typeResponse = await fetch(t.type.url);
                const typeData = await typeResponse.json();
                const typeNameEs = typeData.names.find(n => n.language.name === "es");
                return {
                    ...t,
                    type: {
                        ...t.type,
                        name: typeNameEs ? typeNameEs.name : t.type.name
                    }
                };
            })
        );

        // Obtener habilidades en español
        pokemon.abilities_es = await Promise.all(
            pokemon.abilities.map(async a => {
                const abilityResponse = await fetch(a.ability.url);
                const abilityData = await abilityResponse.json();
                const abilityNameEs = abilityData.names.find(n => n.language.name === "es");
                return {
                    ...a,
                    ability: {
                        ...a.ability,
                        name: abilityNameEs ? abilityNameEs.name : a.ability.name
                    }
                };
            })
        );

        // Obtener estadísticas en español
        pokemon.stats_es = await Promise.all(
            pokemon.stats.map(async s => {
                const statResponse = await fetch(s.stat.url);
                const statData = await statResponse.json();
                const statNameEs = statData.names.find(n => n.language.name === "es");
                return {
                    ...s,
                    stat: {
                        ...s.stat,
                        name: statNameEs ? statNameEs.name : s.stat.name
                    }
                };
            })
        );

        return pokemon;
    } catch (error) {
        console.error('Error al obtener detalles del Pokémon:', url, error);
        return null;
    }
}

// Función para crear badges de tipos
function createTypesBadges(types) {
    return types.map(typeInfo => {
        const typeName = typeInfo.type.name;
        const colorClass = getTypeColor(typeName);
        return `<span class="inline-block px-2 py-1 text-xs rounded-full text-white mr-1 ${colorClass}">
                    ${typeName}
                </span>`;
    }).join('');
}

// Función para obtener colores según el tipo
function getTypeColor(type) {
    const colors = {
        normal: 'bg-gray-400/90', 
        fire: 'bg-orange-500/90', 
        water: 'bg-blue-500/90', 
        electric: 'bg-yellow-400/90',
        grass: 'bg-emerald-500/90', 
        ice: 'bg-cyan-400/90', 
        fighting: 'bg-red-600/90', 
        poison: 'bg-violet-500/90',
        ground: 'bg-amber-600/90', 
        flying: 'bg-sky-400/90', 
        psychic: 'bg-pink-500/90', 
        bug: 'bg-lime-500/90',
        rock: 'bg-stone-500/90', 
        ghost: 'bg-purple-600/90', 
        dragon: 'bg-indigo-600/90', 
        dark: 'bg-gray-800/90',
        steel: 'bg-slate-400/90', 
        fairy: 'bg-pink-400/90'
    };
    return colors[type] || 'bg-gray-400';
}

// Función para mostrar detalles del Pokémon en modal
async function showPokemonDetails(pokemonId) {
    try {
        showLoading(true);
        pokemonModal.classList.remove('hidden');
        pokemonModal.classList.add('flex');
        // Permitir scroll en el modal pero no en el fondo
        document.body.style.overflow = 'hidden';
        modalContent.classList.add('overflow-y-auto', 'max-h-[70vh]');
        const pokemon = allPokemonData.find(p => p.id === pokemonId);
        modalTitle.textContent = `#${String(pokemon.id).padStart(3, '0')} ${pokemon.name_es}`;
        modalContent.innerHTML = `
            <div class="text-center mb-4">
                <img src="${pokemon.sprites.front_default}" 
                     alt="${pokemon.name_es}" 
                     class="w-32 h-32 mx-auto">
            </div>
            <div class="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <h3 class="font-semibold text-gray-700">Altura:</h3>
                    <p>${pokemon.height / 10} m</p>
                </div>
                <div>
                    <h3 class="font-semibold text-gray-700">Peso:</h3>
                    <p>${pokemon.weight / 10} kg</p>
                </div>
            </div>
            <div class="mb-4">
                <h3 class="font-semibold text-gray-700 mb-2">Tipos:</h3>
                ${createTypesBadges(pokemon.types_es)}
            </div>
            <div class="mb-4">
                <h3 class="font-semibold text-gray-700 mb-2">Habilidades:</h3>
                <ul class="list-disc list-inside">
                    ${pokemon.abilities_es.map(ability => 
                        `<li class="capitalize">${ability.ability.name}</li>`
                    ).join('')}
                </ul>
            </div>
            <div>
                <h3 class="font-semibold text-gray-700 mb-2">Estadísticas Base:</h3>
                ${createStatsDisplay(pokemon.stats_es)}
            </div>
        `;
    } catch (error) {
        console.error('Error al cargar detalles del Pokémon:', error);
        showError('Error al cargar los detalles del Pokémon.');
    } finally {
        showLoading(false);
    }
}

// Función para crear display de estadísticas
// Modificar createStatsDisplay para mostrar nombres de estadísticas en español
function createStatsDisplay(stats) {
    return stats.map(stat => {
        const statName = stat.stat.name;
        const statValue = stat.base_stat;
        const percentage = Math.min((statValue / 200) * 100, 100);
        return `
            <div class="mb-2">
                <div class="flex justify-between text-sm">
                    <span class="capitalize">${statName}</span>
                    <span>${statValue}</span>
                </div>
                <div class="w-full bg-gray-200 rounded-full h-2">
                    <div class="bg-blue-500 h-2 rounded-full" style="width: ${percentage}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

// Función para configurar event listeners
function setupEventListeners() {
    prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            displayPokemonGrid();
            updatePaginationControls();
        }
    });
    
    nextBtn.addEventListener('click', () => {
        const totalPages = Math.ceil(filteredPokemon.length / POKEMON_PER_PAGE);
        if (currentPage < totalPages) {
            currentPage++;
            displayPokemonGrid();
            updatePaginationControls();
        }
    });
    
    closeModal.addEventListener('click', () => {
        pokemonModal.classList.add('hidden');
        pokemonModal.classList.remove('flex');
        document.body.style.overflow = '';
    });
    
    pokemonModal.addEventListener('click', (e) => {
        if (e.target === pokemonModal) {
            pokemonModal.classList.add('hidden');
            pokemonModal.classList.remove('flex');
        }
    });

    // Eventos para la sidebar en móvil
    sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('-translate-x-full');
        overlay.classList.toggle('hidden');
        // Solo bloqueamos el scroll del sidebar en móvil
        if (window.innerWidth < 768) {
            document.body.style.overflow = sidebar.classList.contains('-translate-x-full') ? '' : 'auto';
            sidebar.style.overflow = 'auto';
        }
    });

    overlay.addEventListener('click', () => {
        sidebar.classList.add('-translate-x-full');
        overlay.classList.add('hidden');
        document.body.style.overflow = '';
    });

    // Eventos de filtros y orden
    searchInput.addEventListener('input', debounce(() => {
        activeFilters.search = searchInput.value;
        applyFiltersAndRender();
    }, 300));
    
    generationFilter.addEventListener('change', () => {
        activeFilters.generation = generationFilter.value ? parseInt(generationFilter.value) : null;
        applyFiltersAndRender();
    });

    sortFilter.addEventListener('change', () => {
        activeFilters.sort = sortFilter.value;
        applyFiltersAndRender();
    });

    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        activeFilters.search = '';
        activeFilters.types.clear();
        activeFilters.generation = null;
        activeFilters.sort = 'id';
        generationFilter.value = '';
        sortFilter.value = 'id';
        createTypeFilters(); // Vuelve a renderizar los botones de tipo para resetear su estado visual
        applyFiltersAndRender();
    });
}

// Función para configurar los filtros
function setupFilters() {
    createGenerationOptions();
    createTypeFilters();
}

// Función para crear las opciones del select de generación
function createGenerationOptions() {
    for (const gen in generations) {
        const option = document.createElement('option');
        option.value = gen;
        option.textContent = `Gen ${gen} - ${generations[gen].name}`;
        generationFilter.appendChild(option);
    }
}

// Función para crear los botones de tipo

const typeTranslations = {
    normal: 'Normal', fire: 'Fuego', water: 'Agua', electric: 'Eléctrico', grass: 'Planta', ice: 'Hielo',
    fighting: 'Lucha', poison: 'Veneno', ground: 'Tierra', flying: 'Volador', psychic: 'Psíquico', bug: 'Bicho',
    rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro', steel: 'Acero', fairy: 'Hada'
};
function createTypeFilters() {
    typeFiltersContainer.innerHTML = '';
    typeFiltersContainer.className = 'grid grid-cols-2 gap-2';
    allTypes.forEach(type => {
        const button = document.createElement('button');
        const isActive = activeFilters.types.has(type);
        button.textContent = typeTranslations[type] || type;
        button.className = `text-center px-3 py-2 rounded-lg ${getTypeColor(type)} text-white hover:opacity-90 transition text-sm font-semibold`;
        if (isActive) {
            button.classList.add('ring-2', 'ring-blue-500', 'ring-offset-2');
        }
        button.addEventListener('click', () => toggleTypeFilter(type, button));
        typeFiltersContainer.appendChild(button);
    });
}

// Función para manejar el clic en un botón de tipo
function toggleTypeFilter(type, button) {
    if (activeFilters.types.has(type)) {
        activeFilters.types.delete(type);
        button.classList.remove('ring-2', 'ring-blue-500', 'ring-offset-2');
    } else {
        activeFilters.types.add(type);
        button.classList.add('ring-2', 'ring-blue-500', 'ring-offset-2');
    }
    applyFiltersAndRender();
}

// Función para actualizar controles de paginación
function updatePaginationControls() {
    const totalPages = Math.ceil(filteredPokemon.length / POKEMON_PER_PAGE);
    
    pageInfo.textContent = `Página ${currentPage} de ${totalPages || 1}`;
    
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage >= totalPages;
    
    prevBtn.classList.toggle('opacity-50', prevBtn.disabled);
    prevBtn.classList.toggle('cursor-not-allowed', prevBtn.disabled);
    nextBtn.classList.toggle('opacity-50', nextBtn.disabled);
    nextBtn.classList.toggle('cursor-not-allowed', nextBtn.disabled);
}

// Función para actualizar las estadísticas y los badges de filtros
function updateStats() {
    statTotal.textContent = totalPokemonCount;
    statFiltered.textContent = filteredPokemon.length;
    document.getElementById('totalHeader').textContent = totalPokemonCount;
}

function updateActiveFiltersBadges() {
    activeFiltersContainer.innerHTML = '';
    
    if (activeFilters.search) {
        createFilterBadge('Búsqueda: ' + activeFilters.search);
    }

    if (activeFilters.types.size > 0) {
        Array.from(activeFilters.types).forEach(type => {
            createFilterBadge('Tipo: ' + (typeTranslations[type] || type));
        });
    }

    if (activeFilters.generation) {
        const genName = generations[activeFilters.generation].name;
        createFilterBadge('Generación: ' + genName);
    }

    if (activeFilters.sort && activeFilters.sort !== 'id') {
        createFilterBadge('Orden: ' + activeFilters.sort);
    }
}

function createFilterBadge(text) {
    const span = document.createElement('span');
    span.textContent = text;
    span.className = 'bg-indigo-200 text-indigo-800 px-2 py-1 rounded-full text-xs font-medium';
    activeFiltersContainer.appendChild(span);
}

// Funciones auxiliares
function showLoading(show) {
    if (show) {
        loading.classList.remove('hidden');
        pokemonGrid.classList.add('hidden');
    } else {
        loading.classList.add('hidden');
        pokemonGrid.classList.remove('hidden');
    }
}

function showError(message) {
    alert(message);
}

// Función para mostrar detalles del Pokémon al hacer clic
function openModal(pokemonId) {
    showPokemonDetails(pokemonId);
}

// Función de Debouncing
function debounce(func, delay) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), delay);
    };
}
