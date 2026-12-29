export type Role='ADMIN'|'EMPLOYEE'|'CUSTOMER';
export interface User { id:number; name:string; email:string; username?:string; phone?:string; avatar?:string; roles:Role[]; status?:string; }
export interface Category { id:number; name:string; slug:string; }
export interface Brand { id:number; name:string; slug:string; }
export interface ProductVariant { id:number; name?:string; sku:string; price:number; compare_at_price?:number; color?:string; size?:string; grip_size?:string; inventory?:{quantity:number; min_stock:number}; }
export interface Product { id:number; name:string; slug:string; sku:string; base_price:number; thumbnail?:string; description?:string; short_description?:string; category?:Category; brand?:Brand; variants:ProductVariant[]; images?:{id:number;path:string;is_primary:boolean}[]; status?:string; is_featured?:boolean; specs?:Record<string,any>; }
export interface CartItem { stringing?:import('../modules/badminton-utilities/services/shared').Service; id:number; variant_id:number; quantity:number; unit_price:number; variant: ProductVariant & { product: Product }; }
export interface Cart { id:number; items:CartItem[]; }
export interface Order { id:number; code:string; status:string; payment_status:string; payment_method:string; total:number; subtotal:number; discount_amount:number; shipping_fee:number; created_at:string; customer_name:string; customer_phone:string; shipping_address:any; items: any[]; }
export interface ApprovalRequest { id:number; type:string; status:string; reason?:string; old_data?:any; proposed_data?:any; created_at:string; product?:{id:number;name:string;sku:string}; submitter?:{name:string}; reviewer?:{name:string}; }
