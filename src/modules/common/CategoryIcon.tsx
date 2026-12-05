import React from 'react';
import {
  Utensils,
  Car,
  Truck,
  Wrench,
  Settings,
  Clock,
  Briefcase,
  Droplets,
  Coffee,
  LayoutGrid,
  Banknote,
  CircleDollarSign,
  Tag,
} from 'lucide-react';

interface PropsIconoCategoria {
  categoria: string;
  size?: number;
}

// Íconos vectoriales minimalistas y claros a primera vista (cero emojis).
// Para "Depósito" se usa Banknote (billete limpio sin signo "+").
export const CategoryIcon: React.FC<PropsIconoCategoria> = ({ categoria, size = 18 }) => {
  const nombre = (categoria || '').trim();

  switch (nombre) {
    case 'Comida':
      return <Utensils size={size} strokeWidth={2} />;
    case 'Transporte':
      return <Car size={size} strokeWidth={2} />;
    case 'Flete':
      return <Truck size={size} strokeWidth={2} />;
    case 'Materiales':
      return <Wrench size={size} strokeWidth={2} />;
    case 'Servicio':
      return <Settings size={size} strokeWidth={2} />;
    case 'Adelanto':
      return <Clock size={size} strokeWidth={2} />;
    case 'Viático':
      return <Briefcase size={size} strokeWidth={2} />;
    case 'Agua':
      return <Droplets size={size} strokeWidth={2} />;
    case 'Bebida':
      return <Coffee size={size} strokeWidth={2} />;
    case 'Depósito':
      return <Banknote size={size} strokeWidth={2} />;
    case 'Pago proyecto':
      return <CircleDollarSign size={size} strokeWidth={2} />;
    case 'Otros':
      return <LayoutGrid size={size} strokeWidth={2} />;
    default:
      return <Tag size={size} strokeWidth={2} />;
  }
};
