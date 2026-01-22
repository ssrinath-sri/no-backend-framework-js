import { middlewareFun } from "../middleware/middleware";
import { createUserService } from '../service/create-user.service';

const handler = async (event) => {
 try {

   await createUserService(event.body)
    // call service layer
 } catch (error) {
    // try the error's if
 }
}

// keep some middleware

const createUsers = middlewareFun(handler)
