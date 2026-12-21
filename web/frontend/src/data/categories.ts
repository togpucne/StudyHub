export interface CategoryField {
  id: string;
  name: string;
  iconName?: string;
  subCategories: string[];
}

export interface ITCareerField {
  id: string;
  name: string;
  desc: string;
  iconName?: string;
}

// All real fields data is loaded dynamically from database via fieldService.getFields()
export const IT_CAREER_FIELDS: ITCareerField[] = [];
export const STUDY_FIELDS: CategoryField[] = [];
