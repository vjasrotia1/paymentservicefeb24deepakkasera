package com.scaler.paymentservicefeb24deepakkasera.paymentGateways;

import com.stripe.exception.StripeException;

public interface PaymentGateway {
//in this method we should not only pass order id, instead we should pass orderid, amount,callback url etc

    String initiatePayment(Long orderId) throws StripeException;
    //double is used-since amount cant be null

}
