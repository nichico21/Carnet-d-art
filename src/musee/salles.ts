import { ImageSourcePropType } from 'react-native';

export interface SalleMusee {
  /** Identifiant de la salle dans docs/musee/reference/visites.json. */
  id: string;
  nom: string;
  detail: string;
  image: ImageSourcePropType;
}

/** Les visites proposées, chacune avec une vue prise depuis l'entrée. */
export const SALLES: readonly SalleMusee[] = [
  { id: 'classique-ivoire', nom: 'Galerie ivoire', detail: 'Autour des impressionnistes', image: require('../../assets/musee/classique-ivoire.jpg') },
  { id: 'nocturne', nom: 'Nocturne', detail: 'Nuits et lumières', image: require('../../assets/musee/nocturne.jpg') },
  { id: 'abbaye', nom: 'Abbaye', detail: 'Lumières anciennes', image: require('../../assets/musee/abbaye.jpg') },
  { id: 'cabinet-bordeaux', nom: 'Cabinet bordeaux', detail: 'Petits formats, grands regards', image: require('../../assets/musee/cabinet-bordeaux.jpg') },
  { id: 'galerie-contemporaine', nom: 'Galerie contemporaine', detail: 'La couleur prend le large', image: require('../../assets/musee/galerie-contemporaine.jpg') },
  { id: 'grande-enfilade', nom: 'Grande enfilade', detail: 'Une promenade impressionniste', image: require('../../assets/musee/grande-enfilade.jpg') },
];
