import React from "react";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DepartmentData {
  provinces: {
    [provinceName: string]: string[]; // Array of districts
  };
}

export const peruRegionsData: { [departmentName: string]: DepartmentData } = {
  "Lima": {
    provinces: {
      "Lima": [
        "Ancón",
        "Ate",
        "Barranco",
        "Breña",
        "Carabayllo",
        "Chaclacayo",
        "Chorrillos",
        "Cieneguilla",
        "Comas",
        "El Agustino",
        "Independencia",
        "Jesús María",
        "La Molina",
        "La Victoria",
        "Lince",
        "Los Olivos",
        "Lurigancho-Chosica",
        "Lurín",
        "Magdalena del Mar",
        "Miraflores",
        "Pachacámac",
        "Pucusana",
        "Pueblo Libre",
        "Puente Piedra",
        "Punta Hermosa",
        "Punta Negra",
        "Rímac",
        "San Bartolo",
        "San Borja",
        "San Isidro",
        "San Juan de Lurigancho",
        "San Juan de Miraflores",
        "San Luis",
        "San Martín de Porres",
        "San Miguel",
        "Santa Anita",
        "Santa María del Mar",
        "Santa Rosa",
        "Santiago de Surco",
        "Surquillo",
        "Villa El Salvador",
        "Villa María del Triunfo",
        "Cercado de Lima"
      ],
      "Cañete": [
        "San Vicente de Cañete",
        "Mala",
        "Asia",
        "Imperial",
        "Lunahuana",
        "Chilca"
      ],
      "Huaral": [
        "Huaral",
        "Chancay",
        "Aucallama"
      ],
      "Barranca": [
        "Barranca",
        "Supe",
        "Pativilca"
      ],
      "Huaura": [
        "Huacho",
        "Vegueta",
        "Hualmay"
      ]
    }
  },
  "Callao": {
    provinces: {
      "Callao": [
        "Callao",
        "Bellavista",
        "Carmen de la Legua Reynoso",
        "La Perla",
        "La Punta",
        "Ventanilla",
        "Mi Perú"
      ]
    }
  },
  "Cusco": {
    provinces: {
      "Cusco": [
        "Cusco",
        "Wanchaq",
        "San Sebastián",
        "San Jerónimo",
        "Santiago"
      ],
      "Urubamba": [
        "Urubamba",
        "Ollantaytambo",
        "Maras",
        "Machupicchu"
      ],
      "Calca": [
        "Calca",
        "Pisac",
        "San Salvador"
      ],
      "Anta": [
        "Anta",
        "Ancahuasi",
        "Huarocondo"
      ],
      "La Convención": [
        "Santa Ana",
        "Echarati",
        "Quellouno"
      ]
    }
  },
  "Arequipa": {
    provinces: {
      "Arequipa": [
        "Arequipa",
        "Yanahuara",
        "Cayma",
        "José Luis Bustamante y Rivero",
        "Cerro Colorado",
        "Miraflores",
        "Mariano Melgar",
        "Selva Alegre",
        "Sachaca"
      ],
      "Camaná": [
        "Camaná",
        "José María Quimper",
        "Samuel Pastor"
      ],
      "Caylloma": [
        "Chivay",
        "Majes",
        "Cabanaconde"
      ],
      "Islay": [
        "Mollendo",
        "Cocachacra",
        "Punta de Bombón"
      ]
    }
  },
  "La Libertad": {
    provinces: {
      "Trujillo": [
        "Trujillo",
        "Víctor Larco Herrera",
        "Huanchaco",
        "El Porvenir",
        "La Esperanza",
        "Florencia de Mora"
      ],
      "Pacasmayo": [
        "San Pedro de Lloc",
        "Pacasmayo",
        "Guadalupe"
      ],
      "Sánchez Carrión": [
        "Huamachuco",
        "Sarin",
        "Curgos"
      ],
      "Ascope": [
        "Ascope",
        "Chicama",
        "Casa Grande"
      ]
    }
  },
  "Piura": {
    provinces: {
      "Piura": [
        "Piura",
        "Castilla",
        "Catacaos",
        "Tambogrande",
        "Veintiséis de Octubre"
      ],
      "Sullana": [
        "Sullana",
        "Bellavista",
        "Marcavelica",
        "Querecotillo"
      ],
      "Talara": [
        "Pariñas",
        "El Alto",
        "Lobitos",
        "Máncora"
      ],
      "Paita": [
        "Paita",
        "Colán",
        "Yahuandaca"
      ]
    }
  },
  "Lambayeque": {
    provinces: {
      "Chiclayo": [
        "Chiclayo",
        "Pimentel",
        "La Victoria",
        "José Leonardo Ortiz",
        "Reque"
      ],
      "Lambayeque": [
        "Lambayeque",
        "Mochumí",
        "Mórrope",
        "Olmos"
      ],
      "Ferreñafe": [
        "Ferreñafe",
        "Pueblo Nuevo",
        "Pítipo"
      ]
    }
  },
  "Junín": {
    provinces: {
      "Huancayo": [
        "Huancayo",
        "El Tambo",
        "Chilca",
        "Pilcomayo",
        "San Jerónimo de Tunán"
      ],
      "Chanchamayo": [
        "Chanchamayo",
        "La Merced",
        "San Ramón"
      ],
      "Satipo": [
        "Satipo",
        "Coviviriali",
        "Mazamari"
      ],
      "Tarma": [
        "Tarma",
        "Acobamba",
        "Palca"
      ]
    }
  },
  "Ica": {
    provinces: {
      "Ica": [
        "Ica",
        "Parcona",
        "La Tinguiña",
        "Subtanjalla",
        "Santiago",
        "Los Aquijes"
      ],
      "Chincha": [
        "Chincha Alta",
        "Chincha Baja",
        "Grobio Prado",
        "Pueblo Nuevo",
        "Tambo de Mora"
      ],
      "Nazca": [
        "Nazca",
        "Changuillo",
        "Vista Alegre"
      ],
      "Pisco": [
        "Pisco",
        "Paracas",
        "San Andrés",
        "San Clemente"
      ]
    }
  },
  "Ancash": {
    provinces: {
      "Huaraz": [
        "Huaraz",
        "Independencia",
        "Tarica"
      ],
      "Santa": [
        "Chimbote",
        "Nuevo Chimbote",
        "Coishco",
        "Nepeña"
      ],
      "Huaylas": [
        "Caraz",
        "Huallanca",
        "Yura"
      ]
    }
  },
  "San Martín": {
    provinces: {
      "Moyobamba": [
        "Moyobamba",
        "Calzada",
        "Soritor"
      ],
      "San Martín": [
        "Tarapoto",
        "La Banda de Shilcayo",
        "Morales"
      ],
      "Juanjuí": [
        "Juanjuí",
        "Campanilla",
        "Huicungo"
      ]
    }
  },
  "Ajuste Adicional (Otro)": {
    provinces: {
      "Otra Provincia": [
        "Otro Distrito"
      ]
    }
  }
};
