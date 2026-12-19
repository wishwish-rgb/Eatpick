export type School = {
  id: string;
  office: string;
  name: string;
  address: string;
};

export type SchoolMeal = {
  kind: string;
  dishes: { name: string; allergens: number[] }[];
  calories: string;
};
