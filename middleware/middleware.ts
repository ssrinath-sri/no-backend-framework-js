import middy from 'middy';

export const middlewareFun = (handler) => {
    const pipeline = middy(handler, { timeEarlyInMills:0 })
}