export interface PPSource {
  source_name: string;
  source_type: 'auction' | 'fixed_price' | 'private';
  authority_weight: number;
  priority_rank: number;
}
