import { ArrayMinSize,IsArray,IsEmail,IsIn,IsString,Matches,MinLength } from 'class-validator'; import { UUID_LIKE } from '../common/uuid-like.pipe';
export class CreateUserDto{@IsEmail()email:string;@IsString()@MinLength(2)displayName:string;@Matches(UUID_LIKE)departmentId:string;@IsString()@MinLength(6)temporaryPassword:string;@IsArray()@ArrayMinSize(1)@IsIn(['USER','APPROVER','CISO','ADMIN'],{each:true})roles:Array<'USER'|'APPROVER'|'CISO'|'ADMIN'>;@IsArray()@Matches(UUID_LIKE,{each:true})approverDepartmentIds:string[]=[]}
export class UpdateUserStatusDto{@IsIn(['ACTIVE','INACTIVE','LOCKED'])status:'ACTIVE'|'INACTIVE'|'LOCKED'}
export class UpdateUserAccessDto{@IsArray()@ArrayMinSize(1)@IsIn(['USER','APPROVER','CISO','ADMIN'],{each:true})roles:Array<'USER'|'APPROVER'|'CISO'|'ADMIN'>;@IsArray()@Matches(UUID_LIKE,{each:true})approverDepartmentIds:string[]=[]}
export class CreateDepartmentDto{@IsString()@MinLength(2)code:string;@IsString()@MinLength(2)name:string}
